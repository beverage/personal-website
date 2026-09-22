#!/usr/bin/env node
/**
 * Captures the starfield WebGL animation as a seamlessly looping GIF.
 *
 * How it works:
 *   1. Playwright opens a visible browser and loads the site
 *   2. The starfield initialises and fades in under normal real-time
 *   3. requestAnimationFrame is taken over so each frame advances by
 *      exactly 1/fps seconds of animation time — screenshots no longer
 *      cause timing drift
 *   4. Frames are captured, crossfade-blended at the loop boundary,
 *      and encoded into an optimised GIF via ffmpeg
 *
 * Prerequisites:
 *   - Dev server running (`npm run dev`)
 *   - ffmpeg installed (`brew install ffmpeg`)
 *
 * Usage:
 *   node scripts/capture-starfield.mjs
 */

import { execSync } from 'child_process'
import { mkdirSync, rmSync, statSync } from 'fs'
import path from 'path'
import { chromium } from 'playwright'
import sharp from 'sharp'

// ─── Configuration ───────────────────────────────────────────────
const CONFIG = {
	width: 680,
	height: 240,
	fps: 10,
	loopDuration: 120,
	crossfadeDuration: 3,
	warmupDelay: 6000,
	rollSpeedDegPerSec: -1.5,
	url: 'http://localhost:3001',
	outputFile: 'starfield-loop.gif',
}

const FRAMES_DIR = path.resolve('.starfield-frames')
const BLENDED_DIR = path.resolve('.starfield-blended')

function pad(n, len = 5) {
	return String(n).padStart(len, '0')
}

function framePath(dir, i) {
	return path.join(dir, `frame_${pad(i)}.png`)
}

// ─── Step 1: Capture raw frames ─────────────────────────────────

async function captureFrames() {
	const totalFrames =
		(CONFIG.loopDuration + CONFIG.crossfadeDuration) * CONFIG.fps
	const frameDurationMs = 1000 / CONFIG.fps

	console.log(
		`\n📸 Capturing ${totalFrames} frames ` +
			`(${CONFIG.loopDuration}s loop + ${CONFIG.crossfadeDuration}s crossfade)`,
	)
	console.log(
		`   Virtual time step: ${frameDurationMs}ms per frame ` +
			`(${CONFIG.fps} fps)`,
	)

	const browser = await chromium.launch({ headless: false })
	const page = await browser.newPage()
	await page.setViewportSize({
		width: CONFIG.width,
		height: CONFIG.height,
	})

	// ── Init scripts (run before any page JS) ────────────────

	// 1. Deterministic rAF: after capture mode is engaged, each
	//    __renderFrame() call advances virtual time by exactly one
	//    frame and synchronously fires all pending rAF callbacks.
	await page.addInitScript(stepMs => {
		let virtualTime = 0
		const callbacks = new Map()
		let nextId = 1
		let captureMode = false

		window.__startCapture = currentTime => {
			virtualTime = currentTime
			captureMode = true
		}

		window.__renderFrame = () => {
			if (!captureMode) return
			virtualTime += stepMs
			const pending = Array.from(callbacks.entries())
			callbacks.clear()
			for (const [, cb] of pending) {
				try {
					cb(virtualTime)
				} catch (e) {
					console.error(e)
				}
			}
		}

		const origRAF = window.requestAnimationFrame.bind(window)
		const origCAF = window.cancelAnimationFrame.bind(window)

		window.requestAnimationFrame = cb => {
			if (captureMode) {
				const id = nextId++
				callbacks.set(id, cb)
				return id
			}
			return origRAF(cb)
		}

		window.cancelAnimationFrame = id => {
			if (captureMode) {
				callbacks.delete(id)
				return
			}
			origCAF(id)
		}
	}, frameDurationMs)

	// 2. Keep the drawing buffer so screenshots capture WebGL content.
	await page.addInitScript(() => {
		const origGetContext = HTMLCanvasElement.prototype.getContext
		HTMLCanvasElement.prototype.getContext = function (type, attrs) {
			if (type === 'webgl' || type === 'webgl2') {
				attrs = Object.assign({}, attrs, {
					preserveDrawingBuffer: true,
				})
			}
			return origGetContext.call(this, type, attrs)
		}
	})

	// 3. Force page to report as visible for the AnimationController.
	await page.addInitScript(() => {
		Object.defineProperty(document, 'hidden', {
			get: () => false,
			configurable: true,
		})
		Object.defineProperty(document, 'visibilityState', {
			get: () => 'visible',
			configurable: true,
		})
	})

	page.on('pageerror', err => {
		console.warn(`   ⚠ Page error: ${err.message}`)
	})

	// ── Load and wait for starfield ──────────────────────────

	await page.goto(CONFIG.url, { waitUntil: 'networkidle' })
	await page.waitForSelector('canvas', { timeout: 10000 })

	await page.addStyleTag({
		content: `
			body * { visibility: hidden !important; }
			canvas { visibility: visible !important; }
		`,
	})

	console.log(
		`   Waiting ${CONFIG.warmupDelay / 1000}s for starfield ` +
			`to render and fade in…`,
	)
	await page.waitForTimeout(CONFIG.warmupDelay)

	// ── Switch to deterministic capture mode ─────────────────

	await page.evaluate(() => {
		window.__startCapture(performance.now())
	})

	console.log('   Capturing with deterministic virtual time…')
	const captureStart = Date.now()

	for (let i = 0; i < totalFrames; i++) {
		await page.evaluate(() => window.__renderFrame())
		await page.screenshot({ path: framePath(FRAMES_DIR, i) })

		if ((i + 1) % 100 === 0 || i === totalFrames - 1) {
			const elapsed = ((Date.now() - captureStart) / 1000).toFixed(0)
			const eta = (
				(((Date.now() - captureStart) / (i + 1)) * (totalFrames - i - 1)) /
				1000
			).toFixed(0)
			process.stdout.write(
				`\r   Frame ${i + 1} / ${totalFrames}` +
					`  (${elapsed}s elapsed, ~${eta}s remaining)`,
			)
		}
	}

	console.log('\n   ✔ Frame capture complete')
	await browser.close()
}

// ─── Step 2: Rotation-corrected crossfade ────────────────────────

async function blendFrames() {
	const loopFrames = CONFIG.loopDuration * CONFIG.fps
	const crossfadeFrames = CONFIG.crossfadeDuration * CONFIG.fps

	const rawRotation = CONFIG.loopDuration * -CONFIG.rollSpeedDegPerSec
	const rotationCorrection = rawRotation % 360 === 0 ? 0 : rawRotation

	console.log(
		`\n🔀 Blending ${crossfadeFrames} crossfade frames` +
			(rotationCorrection
				? ` (rotation correction: ${rotationCorrection.toFixed(1)}°)`
				: ' (rotation aligned — no correction needed)') +
			'…',
	)

	for (let i = 0; i < loopFrames; i++) {
		const src = framePath(FRAMES_DIR, i)
		const out = framePath(BLENDED_DIR, i)

		if (i < crossfadeFrames) {
			const tailIdx = loopFrames + i
			const tailSrc = framePath(FRAMES_DIR, tailIdx)
			const alpha = i / crossfadeFrames

			let tailData
			if (rotationCorrection !== 0) {
				const rotatedBuf = await sharp(tailSrc)
					.rotate(rotationCorrection, { background: '#000000' })
					.toBuffer({ resolveWithObject: true })

				const cropLeft = Math.round((rotatedBuf.info.width - CONFIG.width) / 2)
				const cropTop = Math.round((rotatedBuf.info.height - CONFIG.height) / 2)

				tailData = await sharp(rotatedBuf.data)
					.extract({
						left: cropLeft,
						top: cropTop,
						width: CONFIG.width,
						height: CONFIG.height,
					})
					.ensureAlpha()
					.raw()
					.toBuffer()
			} else {
				tailData = await sharp(tailSrc).ensureAlpha().raw().toBuffer()
			}

			const { data: startData, info } = await sharp(src)
				.ensureAlpha()
				.raw()
				.toBuffer({ resolveWithObject: true })

			const blended = Buffer.alloc(startData.length)
			for (let p = 0; p < startData.length; p += 4) {
				blended[p] = Math.round(
					startData[p] * alpha + tailData[p] * (1 - alpha),
				)
				blended[p + 1] = Math.round(
					startData[p + 1] * alpha + tailData[p + 1] * (1 - alpha),
				)
				blended[p + 2] = Math.round(
					startData[p + 2] * alpha + tailData[p + 2] * (1 - alpha),
				)
				blended[p + 3] = 255
			}

			await sharp(blended, {
				raw: {
					width: info.width,
					height: info.height,
					channels: 4,
				},
			})
				.removeAlpha()
				.png()
				.toFile(out)
		} else {
			await sharp(src).removeAlpha().png().toFile(out)
		}

		if ((i + 1) % 100 === 0 || i === loopFrames - 1) {
			process.stdout.write(`\r   Blended ${i + 1} / ${loopFrames}`)
		}
	}

	console.log('\n   ✔ Crossfade blending complete')
}

// ─── Step 3: Encode to GIF via ffmpeg (two-pass palette) ─────────

function encodeGif() {
	const outputPath = path.resolve(CONFIG.outputFile)
	const palettePath = path.join(BLENDED_DIR, 'palette.png')
	const input = `${BLENDED_DIR}/frame_%05d.png`

	console.log('\n🎞  Encoding GIF (two-pass palette optimization)…')

	execSync(
		`ffmpeg -y -framerate ${CONFIG.fps} -i "${input}" ` +
			`-vf "format=rgb24,palettegen=max_colors=64:stats_mode=diff" ` +
			`"${palettePath}"`,
		{ stdio: 'pipe' },
	)

	execSync(
		`ffmpeg -y -framerate ${CONFIG.fps} -i "${input}" ` +
			`-i "${palettePath}" ` +
			`-filter_complex "[0:v]format=rgb24[v];[v][1:v]paletteuse=dither=floyd_steinberg:diff_mode=rectangle" ` +
			`-loop 0 "${outputPath}"`,
		{ stdio: 'pipe' },
	)

	const sizeMB = (statSync(outputPath).size / 1024 / 1024).toFixed(1)
	console.log(`   ✔ GIF written to ${outputPath}  (${sizeMB} MB)`)
}

// ─── Main ────────────────────────────────────────────────────────

async function main() {
	const totalRotation = (
		CONFIG.loopDuration * Math.abs(CONFIG.rollSpeedDegPerSec)
	).toFixed(1)
	console.log(
		`\n⚙  Loop: ${CONFIG.loopDuration}s  |  ` +
			`Crossfade: ${CONFIG.crossfadeDuration}s  |  ` +
			`Rotation: ${totalRotation}°  |  ` +
			`${CONFIG.width}×${CONFIG.height} @ ${CONFIG.fps} fps`,
	)

	rmSync(FRAMES_DIR, { recursive: true, force: true })
	rmSync(BLENDED_DIR, { recursive: true, force: true })
	mkdirSync(FRAMES_DIR, { recursive: true })
	mkdirSync(BLENDED_DIR, { recursive: true })

	await captureFrames()
	await blendFrames()
	encodeGif()

	rmSync(FRAMES_DIR, { recursive: true, force: true })
	rmSync(BLENDED_DIR, { recursive: true, force: true })

	console.log(
		`\n✅ Done! ${CONFIG.loopDuration}s seamless loop at ` +
			`${CONFIG.width}×${CONFIG.height} / ${CONFIG.fps} fps\n`,
	)
}

main().catch(err => {
	console.error('\n❌ Error:', err.message || err)
	process.exit(1)
})
