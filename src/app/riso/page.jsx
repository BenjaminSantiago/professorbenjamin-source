/* eslint-disable @next/next/no-img-element -- previews are generated client-side as blob/data URLs */
'use client'

import { useRef, useState } from 'react'
import JSZip from 'jszip'

/**
 * CHUNK 1 / 4 — Imports, State, Helpers, ZIP setup, image loading
 *
 * This section:
 * - Declares all top-level React state (images, pages, RGB, CMYK, mixers)
 * - Implements image loading + “large image” flag
 * - Provides ZIP helpers
 * - Provides thumbnail generator (for low-res previews)
 * - Provides utilities for CMYK → RGB → Luminance
 */

export default function RisoPage() 
{

  // ------------------------------------------------------------
  // 🟦 STATE
  // ------------------------------------------------------------

  // Original uploaded images
  // Each: { id, name, url, width, height, imgEl, isLarge }
  const [images, setImages] = useState([])

  // Contact sheet settings
  const [imagesPerRow, setImagesPerRow] = useState(3)

  // Pages (full-res contact sheet PNGs)
  const [contactPages, setContactPages] = useState([])

  // RGB plates
  const [rgbSheets, setRgbSheets] = useState([])

  // CMYK plates
  const [cmykSheets, setCmykSheets] = useState([])

  // Mixer results (from new feature)
  const [mixedSheets, setMixedSheets] = useState([])

  // Which view is active?
  const [viewMode, setViewMode] = useState('none')
  // 'none' | 'original' | 'contact' | 'rgb' | 'cmyk' | 'mixed'

  // Canvas refs for contact sheets (full-res data)
  const contactCanvasesRef = useRef([])

  // Thumbnail cache (per-page thumbnail URLs)
  const thumbCacheRef = useRef({})


  // ------------------------------------------------------------
  // 🟩 CONSTANTS
  // ------------------------------------------------------------

  // 11x17 at 150dpi (portrait)
  const PAGE_WIDTH = 1650
  const PAGE_HEIGHT = 2550

  // Margins around grid area
  const MARGIN = 100

  // Spacing inside grid
  const H_SPACING = 20
  const V_SPACING = 20


  // ------------------------------------------------------------
  // 🟪 FILE LOADING
  // ------------------------------------------------------------

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return

    const loaded = await Promise.all(
      files.map((file, i) => loadImageFromFile(file, i))
    )

    setImages(loaded)

    // Reset downstream data
    setContactPages([])
    setRgbSheets([])
    setCmykSheets([])
    setMixedSheets([])
    contactCanvasesRef.current = []
    thumbCacheRef.current = {}

    setViewMode('original')
  }


  // Load PNG/JPG, detect large images
  function loadImageFromFile(file, index) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file)
      const img = new Image()
      img.onload = () => {
        resolve({
          id: `${file.name}-${index}-${Date.now()}`,
          name: file.name,
          url,
          width: img.width,
          height: img.height,
          imgEl: img,
          isLarge: img.width > 1000 || img.height > 1000,
        })
      }
      img.src = url
    })
  }


  // ------------------------------------------------------------
  // 🟧 ZIP HELPERS
  // ------------------------------------------------------------

  // Creates ZIP containing an array of { filename, dataURL }
  async function makeZipFile(zipName, files) {
    const zip = new JSZip()

    files.forEach(({ filename, dataURL }) => {
      const base64 = dataURL.split(',')[1]
      zip.file(filename, base64, { base64: true })
    })

    const blob = await zip.generateAsync({ type: 'blob' })
    triggerBlobDownload(blob, zipName)
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // Regular single-file download
  function triggerDownload(dataURL, filename) {
    const a = document.createElement('a')
    a.href = dataURL
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }


  // ------------------------------------------------------------
  // 🟦 LOW-RES THUMBNAIL GENERATOR
  // ------------------------------------------------------------

  /**
   * Creates a **preview-only thumbnail** for display.
   * Full resolution is still available for download.
   *
   * thumbWidth = 350px (adjustable)
   */
  function makeThumbnail(dataURL, width, height, pageKey) {
    const thumbWidth = 350
    const scale = thumbWidth / width
    const thumbHeight = height * scale

    const canvas = document.createElement('canvas')
    canvas.width = thumbWidth
    canvas.height = thumbHeight

    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const img = new Image()

    return new Promise((resolve) => {
      img.onload = () => {
        ctx.drawImage(img, 0, 0, thumbWidth, thumbHeight)
        const thumbURL = canvas.toDataURL('image/png')
        thumbCacheRef.current[pageKey] = thumbURL
        resolve(thumbURL)
      }
      img.src = dataURL
    })
  }


  // ------------------------------------------------------------
  // 🟫 CMYK → RGB → LUMINANCE HELPERS
  // ------------------------------------------------------------

  // Convert CMYK (0–1) to approximate RGB (0–255)
  function cmykToRgb(C, M, Y, K) {
    const R = 255 * (1 - C) * (1 - K)
    const G = 255 * (1 - M) * (1 - K)
    const B = 255 * (1 - Y) * (1 - K)
    return [R, G, B]
  }

  // Photoshop luminance
  function rgbToLuminance(R, G, B) {
    return Math.round(0.299 * R + 0.587 * G + 0.114 * B)
  }

  // ------------------------------------------------------------
  // 🟦 CONTACT SHEET GENERATION
  // ------------------------------------------------------------

  const handleGenerateContactSheets = async () => {
    if (!images.length) return

    // Reset downstream
    setRgbSheets([])
    setCmykSheets([])
    setMixedSheets([])
    contactCanvasesRef.current = []
    setContactPages([])

    const cols = imagesPerRow

    // Usable grid region
    const gridWidth = PAGE_WIDTH - 2 * MARGIN
    const gridHeight = PAGE_HEIGHT - 2 * MARGIN

    // Compute uniform cell width
    const cellWidth =
      (gridWidth - H_SPACING * (cols - 1)) / cols

    // Total number of rows
    const totalRows = Math.ceil(images.length / cols)

    // Precompute row heights (based on tallest image per row)
    const rowHeights = []
    for (let row = 0; row < totalRows; row++) {
      let maxRowHeight = 0
      for (let col = 0; col < cols; col++) {
        const idx = row * cols + col
        if (idx >= images.length) break

        const img = images[idx]
        const scale = cellWidth / img.width
        const scaledHeight = img.height * scale

        if (scaledHeight > maxRowHeight) {
          maxRowHeight = scaledHeight
        }
      }
      rowHeights.push(maxRowHeight)
    }

    // Pagination: never split rows
    const pages = []
    let current = { rows: [], totalHeight: 0 }

    for (let row = 0; row < totalRows; row++) {
      const rowHeight = rowHeights[row]

      // Height required if added
      let needed = rowHeight
      if (current.rows.length > 0) {
        needed += V_SPACING
      }

      // If this row doesn't fit, start a new page
      if (
        current.rows.length > 0 &&
        current.totalHeight + needed > gridHeight
      ) {
        pages.push(current)
        current = { rows: [], totalHeight: 0 }
      }

      if (current.rows.length > 0) {
        current.totalHeight += V_SPACING
      }
      current.rows.push(row)
      current.totalHeight += rowHeight
    }

    if (current.rows.length) pages.push(current)

    // Render each page
    const results = []
    const canvases = []

    for (let p = 0; p < pages.length; p++) {
      const page = pages[p]

      // Full-res canvas
      const canvas = document.createElement('canvas')
      canvas.width = PAGE_WIDTH
      canvas.height = PAGE_HEIGHT

      const ctx = canvas.getContext('2d', { willReadFrequently: true })

      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT)

      // Vertically center inside grid
      const extraV = gridHeight - page.totalHeight
      let y = MARGIN + extraV / 2

      page.rows.forEach((rowIndex) => {
        const rowHeight = rowHeights[rowIndex]

        // Count how many images in this row
        const count = Math.min(
          images.length - rowIndex * cols,
          cols
        )

        const rowContentWidth =
          count * cellWidth + (count - 1) * H_SPACING

        const extraH = gridWidth - rowContentWidth
        let x = MARGIN + extraH / 2

        for (let col = 0; col < count; col++) {
          const idx = rowIndex * cols + col
          const img = images[idx]

          const scale = cellWidth / img.width
          const w = cellWidth
          const h = img.height * scale

          const offsetY = (rowHeight - h) / 2

          ctx.drawImage(img.imgEl, x, y + offsetY, w, h)

          x += w + H_SPACING
        }

        y += rowHeight + V_SPACING
      })

      // Full-resolution PNG URL
      const url = canvas.toDataURL('image/png')
      canvases.push(canvas)

      // STORE: we will use these for RGB/CMYK generation
      contactCanvasesRef.current = canvases

      // Create a low-res preview thumbnail
      const pageKey = `contact-${p + 1}`
      const thumbURL = await makeThumbnail(
        url,
        PAGE_WIDTH,
        PAGE_HEIGHT,
        pageKey
      )

      // Push preview + index
      results.push({
        index: p + 1,
        url,          // full resolution
        thumb: thumbURL, // low-res for preview
      })
    }

    setContactPages(results)
    setViewMode('contact')
  }
  // ------------------------------------------------------------
  // 🟪 MIXER CONFIG STATE
  // ------------------------------------------------------------

  // How many composite outputs? (1, 2, or 3)
  const [mixerOutputCount, setMixerOutputCount] = useState(1)

  // Which source are we mixing? "rgb" or "cmyk"
  const [mixerSource, setMixerSource] = useState(null)

  /**
   * mixerAssignments:
   * {
   *   0: ['R','G'],
   *   1: ['B'],
   *   2: ['R','B']  // (if CMYK, keys could be ['C','M','Y','K'])
   * }
   */
  const [mixerAssignments, setMixerAssignments] = useState({})

  const RGB_CHANNELS = ['R', 'G', 'B']
  const CMYK_CHANNELS = ['C', 'M', 'Y', 'K']

  function initMixerFor(sourceMode) {
    setMixerSource(sourceMode)

    // Default: 1 output including all channels of that mode
    setMixerOutputCount(1)

    const baseChannels =
      sourceMode === 'rgb' ? RGB_CHANNELS : CMYK_CHANNELS

    setMixerAssignments({
      0: [...baseChannels],
    })
  }

  function updateMixerOutputCount(newCount) {
    const count = Math.max(1, Math.min(newCount, 3))

    const baseChannels =
      mixerSource === 'rgb' ? RGB_CHANNELS : CMYK_CHANNELS

    setMixerOutputCount(count)

    setMixerAssignments((prev) => {
      const next = { ...prev }

      // Ensure each output index has an array
      for (let i = 0; i < count; i++) {
        if (!next[i]) {
          // Default new rows to empty selection
          next[i] = []
        }
      }

      // Remove any higher indices
      Object.keys(next).forEach((k) => {
        const idx = Number(k)
        if (idx >= count) {
          delete next[idx]
        }
      })

      // If everything ended up empty, seed channel 0 with all channels
      const allEmpty = Object.values(next).every(
        (arr) => !arr || arr.length === 0
      )
      if (allEmpty && count === 1) {
        next[0] = [...baseChannels]
      }

      return next
    })
  }

  function toggleMixerChannel(outputIndex, channelKey) {
    setMixerAssignments((prev) => {
      const existing = prev[outputIndex] || []
      const has = existing.includes(channelKey)
      const nextChannels = has
        ? existing.filter((c) => c !== channelKey)
        : [...existing, channelKey]

      return {
        ...prev,
        [outputIndex]: nextChannels,
      }
    })
  }


  // ------------------------------------------------------------
  // 🟥 RGB PLATES (full-res + thumbnails + ZIP per page)
  // ------------------------------------------------------------
  const handleGenerateRgbSheets = async () => {
    const canvases = contactCanvasesRef.current
    if (!canvases.length) return
  
    const result = []
  
    for (let p = 0; p < canvases.length; p++) {
      const pageCanvas = canvases[p]
      const width = pageCanvas.width
      const height = pageCanvas.height
  
      const baseCtx = pageCanvas.getContext('2d', { willReadFrequently: true })
      const baseImageData = baseCtx.getImageData(0, 0, width, height)
      const base = baseImageData.data
  
      // R, G, B canvases
      const rCanvas = document.createElement('canvas')
      const gCanvas = document.createElement('canvas')
      const bCanvas = document.createElement('canvas')
      rCanvas.width = gCanvas.width = bCanvas.width = width
      rCanvas.height = gCanvas.height = bCanvas.height = height
  
      const rCtx = rCanvas.getContext('2d', { willReadFrequently: true })
      const gCtx = gCanvas.getContext('2d', { willReadFrequently: true })
      const bCtx = bCanvas.getContext('2d', { willReadFrequently: true })
  
      rCtx.fillStyle = gCtx.fillStyle = bCtx.fillStyle = '#ffffff'
      rCtx.fillRect(0, 0, width, height)
      gCtx.fillRect(0, 0, width, height)
      bCtx.fillRect(0, 0, width, height)
  
      const rData = rCtx.getImageData(0, 0, width, height)
      const gData = gCtx.getImageData(0, 0, width, height)
      const bData = bCtx.getImageData(0, 0, width, height)
  
      const rArr = rData.data
      const gArr = gData.data
      const bArr = bData.data
  
      // Per-channel grayscale, not inverted.
      for (let i = 0; i < base.length; i += 4) {
        const R = base[i]
        const G = base[i + 1]
        const B = base[i + 2]
        const A = base[i + 3]
  
        const rGray = R      // no inversion
        const gGray = G
        const bGray = B
  
        // R plate
        rArr[i] = rArr[i + 1] = rArr[i + 2] = rGray
        rArr[i + 3] = A
  
        // G plate
        gArr[i] = gArr[i + 1] = gArr[i + 2] = gGray
        gArr[i + 3] = A
  
        // B plate
        bArr[i] = bArr[i + 1] = bArr[i + 2] = bGray
        bArr[i + 3] = A
      }
  
      rCtx.putImageData(rData, 0, 0)
      gCtx.putImageData(gData, 0, 0)
      bCtx.putImageData(bData, 0, 0)
  
      const Rurl = rCanvas.toDataURL('image/png')
      const Gurl = gCanvas.toDataURL('image/png')
      const Burl = bCanvas.toDataURL('image/png')
  
      // Keep thumbnails for the preview UI.
      const thumbR = await makeThumbnail(Rurl, width, height, `rgb-R-${p + 1}`)
      const thumbG = await makeThumbnail(Gurl, width, height, `rgb-G-${p + 1}`)
      const thumbB = await makeThumbnail(Burl, width, height, `rgb-B-${p + 1}`)
  
      result.push({
        pageIndex: p + 1,
        R: Rurl,
        G: Gurl,
        B: Burl,
        thumbs: {
          R: thumbR,
          G: thumbG,
          B: thumbB,
        },
      })
    }
  
    // EXACT SAME STATE UPDATES AS BEFORE (critical)
    setRgbSheets(result)
    setCmykSheets([])
    setMixedSheets([])
    setViewMode('rgb')
    initMixerFor('rgb')
  }
  
  
  async function downloadRgbZipForPage(sheet) {
    await makeZipFile(`rgb-page-${sheet.pageIndex}.zip`, [
      { filename: 'R.png', dataURL: sheet.R },
      { filename: 'G.png', dataURL: sheet.G },
      { filename: 'B.png', dataURL: sheet.B },
    ])
  }


  // ------------------------------------------------------------
  // 🟩 CMYK PLATES (full-res + thumbnails + ZIP per page)
  // ------------------------------------------------------------

  const handleGenerateCmykSheets = async () => {
    const canvases = contactCanvasesRef.current
    if (!canvases.length) return

    const result = []

    for (let p = 0; p < canvases.length; p++) {
      const pageCanvas = canvases[p]
      const width = pageCanvas.width
      const height = pageCanvas.height

      const baseCtx = pageCanvas.getContext(
        '2d',
        { willReadFrequently: true }
      )
      const baseImageData = baseCtx.getImageData(0, 0, width, height)
      const base = baseImageData.data

      const cCanvas = document.createElement('canvas')
      const mCanvas = document.createElement('canvas')
      const yCanvas = document.createElement('canvas')
      const kCanvas = document.createElement('canvas')

      cCanvas.width =
        mCanvas.width =
        yCanvas.width =
        kCanvas.width =
          width
      cCanvas.height =
        mCanvas.height =
        yCanvas.height =
        kCanvas.height =
          height

      const cCtx = cCanvas.getContext('2d', { willReadFrequently: true })
      const mCtx = mCanvas.getContext('2d', { willReadFrequently: true })
      const yCtx = yCanvas.getContext('2d', { willReadFrequently: true })
      const kCtx = kCanvas.getContext('2d', { willReadFrequently: true })

      cCtx.fillStyle =
        mCtx.fillStyle =
        yCtx.fillStyle =
        kCtx.fillStyle =
          '#ffffff'
      cCtx.fillRect(0, 0, width, height)
      mCtx.fillRect(0, 0, width, height)
      yCtx.fillRect(0, 0, width, height)
      kCtx.fillRect(0, 0, width, height)

      const cData = cCtx.getImageData(0, 0, width, height)
      const mData = mCtx.getImageData(0, 0, width, height)
      const yData = yCtx.getImageData(0, 0, width, height)
      const kData = kCtx.getImageData(0, 0, width, height)

      const cArr = cData.data
      const mArr = mData.data
      const yArr = yData.data
      const kArr = kData.data

      for (let i = 0; i < base.length; i += 4) {
        const R = base[i] / 255
        const G = base[i + 1] / 255
        const B = base[i + 2] / 255
        const A = base[i + 3]

        const K = 1 - Math.max(R, G, B)
        let C = 0, M = 0, Y = 0

        if (K < 1) {
          C = (1 - R - K) / (1 - K)
          M = (1 - G - K) / (1 - K)
          Y = (1 - B - K) / (1 - K)
        }

        const cGray = Math.round((1 - C) * 255)
        const mGray = Math.round((1 - M) * 255)
        const yGray = Math.round((1 - Y) * 255)
        const kGray = Math.round((1 - K) * 255)

        // C
        cArr[i] = cArr[i + 1] = cArr[i + 2] = cGray
        cArr[i + 3] = A
        // M
        mArr[i] = mArr[i + 1] = mArr[i + 2] = mGray
        mArr[i + 3] = A
        // Y
        yArr[i] = yArr[i + 1] = yArr[i + 2] = yGray
        yArr[i + 3] = A
        // K
        kArr[i] = kArr[i + 1] = kArr[i + 2] = kGray
        kArr[i + 3] = A
      }

      cCtx.putImageData(cData, 0, 0)
      mCtx.putImageData(mData, 0, 0)
      yCtx.putImageData(yData, 0, 0)
      kCtx.putImageData(kData, 0, 0)

      const Curl = cCanvas.toDataURL('image/png')
      const Murl = mCanvas.toDataURL('image/png')
      const Yurl = yCanvas.toDataURL('image/png')
      const Kurl = kCanvas.toDataURL('image/png')

      // Thumbnails
      const thumbC = await makeThumbnail(Curl, width, height, `cmyk-C-${p + 1}`)
      const thumbM = await makeThumbnail(Murl, width, height, `cmyk-M-${p + 1}`)
      const thumbY = await makeThumbnail(Yurl, width, height, `cmyk-Y-${p + 1}`)
      const thumbK = await makeThumbnail(Kurl, width, height, `cmyk-K-${p + 1}`)

      result.push({
        pageIndex: p + 1,
        C: Curl,
        M: Murl,
        Y: Yurl,
        K: Kurl,
        thumbs: {
          C: thumbC,
          M: thumbM,
          Y: thumbY,
          K: thumbK,
        },
      })
    }

    setCmykSheets(result)
    setRgbSheets([])
    setMixedSheets([])
    setViewMode('cmyk')
    initMixerFor('cmyk')
  }

  async function downloadCmykZipForPage(sheet) {
    await makeZipFile(`cmyk-page-${sheet.pageIndex}.zip`, [
      { filename: 'C.png', dataURL: sheet.C },
      { filename: 'M.png', dataURL: sheet.M },
      { filename: 'Y.png', dataURL: sheet.Y },
      { filename: 'K.png', dataURL: sheet.K },
    ])
  }


  // ------------------------------------------------------------
  // 🟨 SINGLE-GRAYSCALE (LUMINANCE) MIX
  // ------------------------------------------------------------

  const handleGenerateSingleGrayscale = async () => {
    const canvases = contactCanvasesRef.current
    if (!canvases.length || !mixerSource) return

    const result = []

    for (let p = 0; p < canvases.length; p++) {
      const pageCanvas = canvases[p]
      const width = pageCanvas.width
      const height = pageCanvas.height

      const baseCtx = pageCanvas.getContext('2d', {
        willReadFrequently: true,
      })
      const baseImageData = baseCtx.getImageData(0, 0, width, height)
      const base = baseImageData.data

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })

      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)

      const outData = ctx.getImageData(0, 0, width, height)
      const outArr = outData.data

      // Use RGB and luminance formula for both RGB + CMYK modes
      for (let i = 0; i < base.length; i += 4) {
        const R = base[i]
        const G = base[i + 1]
        const B = base[i + 2]
        const A = base[i + 3]

        const gray = rgbToLuminance(R, G, B)

        outArr[i] = outArr[i + 1] = outArr[i + 2] = gray
        outArr[i + 3] = A
      }

      ctx.putImageData(outData, 0, 0)

      const url = canvas.toDataURL('image/png')
      const thumb = await makeThumbnail(url, width, height, `gray-${p + 1}`)

      result.push({
        pageIndex: p + 1,
        outputs: [
          {
            label: 'Gray',
            url,
            thumb,
          },
        ],
      })
    }

    setMixedSheets(result)
    // stay in 'rgb' or 'cmyk' view, but show mixed underneath
  }


  // ------------------------------------------------------------
  // 🟩 MULTI-CHANNEL MIXER (AVERAGE OF SELECTED CHANNELS)
  // ------------------------------------------------------------

  const handleGenerateMixedOutputs = async () => {
    const canvases = contactCanvasesRef.current
    if (!canvases.length || !mixerSource) return

    const channelKeys =
      mixerSource === 'rgb' ? RGB_CHANNELS : CMYK_CHANNELS

    const result = []

    for (let p = 0; p < canvases.length; p++) {
      const pageCanvas = canvases[p]
      const width = pageCanvas.width
      const height = pageCanvas.height

      const baseCtx = pageCanvas.getContext('2d', {
        willReadFrequently: true,
      })
      const baseImageData = baseCtx.getImageData(0, 0, width, height)
      const base = baseImageData.data

      // Prepare one canvas per output
      const outputsForPage = []
      const outputCanvases = []
      const outputCtxs = []
      const outputData = []
      const outputArrays = []

      for (let o = 0; o < mixerOutputCount; o++) {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d', { willReadFrequently: true })

        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, width, height)

        const imgData = ctx.getImageData(0, 0, width, height)

        outputCanvases.push(canvas)
        outputCtxs.push(ctx)
        outputData.push(imgData)
        outputArrays.push(imgData.data)

        outputsForPage.push({
          label: `Channel ${o + 1}`,
          url: null,
          thumb: null,
        })
      }

      // Per-pixel mixing
      for (let i = 0; i < base.length; i += 4) {
        const R255 = base[i]
        const G255 = base[i + 1]
        const B255 = base[i + 2]
        const A = base[i + 3]

        // Normalize for CMYK math
        const R = R255 / 255
        const G = G255 / 255
        const B = B255 / 255

        let C = 0, M = 0, Y = 0, K = 0
        if (mixerSource === 'cmyk') {
          K = 1 - Math.max(R, G, B)
          if (K < 1) {
            C = (1 - R - K) / (1 - K)
            M = (1 - G - K) / (1 - K)
            Y = (1 - B - K) / (1 - K)
          }
        }

        for (let o = 0; o < mixerOutputCount; o++) {
          const selected = mixerAssignments[o] || []

          if (!selected.length) {
            // If no channels selected, leave white
            continue
          }

          let gray = 255

          if (mixerSource === 'rgb') {
            // Average the selected RGB channels (0–255)
            const xs = []

            if (selected.includes('R')) xs.push(R255)
            if (selected.includes('G')) xs.push(G255)
            if (selected.includes('B')) xs.push(B255)

            if (xs.length) {
              const sum = xs.reduce((acc, v) => acc + v, 0)
              gray = Math.round(sum / xs.length)
            }
          } else {
            // CMYK mode: average ink amounts, then map to grayscale
            const inks = []

            if (selected.includes('C')) inks.push(C)
            if (selected.includes('M')) inks.push(M)
            if (selected.includes('Y')) inks.push(Y)
            if (selected.includes('K')) inks.push(K)

            if (inks.length) {
              const sumInk = inks.reduce((acc, v) => acc + v, 0)
              const avgInk = sumInk / inks.length
              gray = Math.round((1 - avgInk) * 255)
            }
          }

          const arr = outputArrays[o]
          arr[i] = arr[i + 1] = arr[i + 2] = gray
          arr[i + 3] = A
        }
      }

      // Finalize each output canvas for this page
      for (let o = 0; o < mixerOutputCount; o++) {
        const ctx = outputCtxs[o]
        const imgData = outputData[o]

        ctx.putImageData(imgData, 0, 0)

        const url = outputCanvases[o].toDataURL('image/png')
        const thumb = await makeThumbnail(
          url,
          width,
          height,
          `mixed-${p + 1}-${o + 1}`
        )

        outputsForPage[o].url = url
        outputsForPage[o].thumb = thumb
      }

      result.push({
        pageIndex: p + 1,
        outputs: outputsForPage,
      })
    }

    setMixedSheets(result)
    // remain in RGB or CMYK view; mixed appears beneath
  }

  // ZIP for mixed outputs per page
  async function downloadMixedZipForPage(pageMixes) {
    const files = pageMixes.outputs
      .filter((o) => o.url)
      .map((o, idx) => ({
        filename: `mixed-${idx + 1}.png`,
        dataURL: o.url,
      }))

    if (!files.length) return

    await makeZipFile(`mixed-page-${pageMixes.pageIndex}.zip`, files)
  }


  // ------------------------------------------------------------
  // 🟩 MIXER UI COMPONENT
  // ------------------------------------------------------------
  function renderMixerUI() {
    if (!mixerSource) return null

    const chKeys = mixerSource === 'rgb' ? RGB_CHANNELS : CMYK_CHANNELS

    return (
    <div className ="riso-mixer-container">
      <div className="riso-section riso-mixer">
        <h3 className="riso-subsubtitle">
          Channel Composer / Mixer
        </h3>

        {/* SINGLE GRAYSCALE BUTTON */}
        <button
          className="riso-button"
          onClick={handleGenerateSingleGrayscale}
        >
          Generate 1-Channel Grayscale (Photoshop luminance)
        </button>

        {/* MULTI-CHANNEL SECTION */}
        <div className="riso-mixer-row">

          <label className="riso-label-inline">
            Number of Output Channels:
          </label>

          <select
            value={mixerOutputCount}
            onChange={(e) =>
              updateMixerOutputCount(Number(e.target.value))
            }
            className="riso-select"
          >
            <option value={1}>1 Channel</option>
            <option value={2}>2 Channels</option>
            {/* Only allow 3 for CMYK */}
            {mixerSource === 'cmyk' && (
              <option value={3}>3 Channels</option>
            )}
          </select>
        </div>

        {/* TOGGLE GRID */}
        <div className="riso-mixer-table">
          {Array.from({ length: mixerOutputCount }).map((_, idx) => (
            <div key={idx} className="riso-mixer-rowblock">
              <div className="riso-mixer-title">
                Composite Channel {idx + 1}
              </div>

              <div className="riso-mixer-buttons">
                {chKeys.map((ch) => {
                  const active =
                    (mixerAssignments[idx] || []).includes(ch)

                  return (
                    <button
                      key={ch}
                      className={
                        active
                          ? 'riso-mixbtn riso-mixbtn-active'
                          : 'riso-mixbtn'
                      }
                      onClick={() => toggleMixerChannel(idx, ch)}
                    >
                      {ch}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        <button
          className="riso-button riso-button-primary"
          onClick={handleGenerateMixedOutputs}
        >
          Generate Combined Channels
        </button>
      </div>
      </div>
    )
  }


  // ------------------------------------------------------------
  // 🟦 UI — MAIN RETURN
  // ------------------------------------------------------------
  return (
    <main className="riso-page">

      <h1 className="riso-title">Risograph Tool</h1>
      <p className="riso-description">
        Create 11×17 contact sheets, split them into RGB / CMYK plates,
        generate grayscale mixes, or build custom 1–3 channel combinations.
      </p>


      {/* ------------------------------------------------------- */}
      {/* UPLOAD */}
      {/* ------------------------------------------------------- */}
      <section className="riso-section">
        <label className="riso-label" htmlFor="riso-file-input">Upload PNG or JPEG images:</label>
        <input
          id="riso-file-input"
          type="file"
          accept="image/png,image/jpeg"
          multiple
          onChange={handleFiles}
          className="riso-file-input"
        />
      </section>


      {/* ------------------------------------------------------- */}
      {/* CONTACT SHEET SETTINGS (only when images loaded) */}
      {/* ------------------------------------------------------- */}
      {images.length > 0 && (
        <section className="riso-section">
          <h2 className="riso-subtitle">Contact Sheet Settings</h2>

          <div className="riso-settings-row">

            <div className="riso-setting">
              <label className="riso-label-inline">
                Images per row:
              </label>
              <select
                value={imagesPerRow}
                onChange={(e) => setImagesPerRow(Number(e.target.value))}
                className="riso-select"
              >
                <option value={3}>3 per row</option>
                <option value={4}>4 per row</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleGenerateContactSheets}
              className="riso-button riso-button-primary"
            >
              Generate Contact Sheets
            </button>
          </div>
        </section>
      )}


      {/* ------------------------------------------------------- */}
      {/* CHANNEL SEPARATION CONTROLS (only once contact pages exist) */}
      {/* ------------------------------------------------------- */}
      {contactPages.length > 0 && (
        <section className="riso-section">
          <h2 className="riso-subtitle">Channel Separation</h2>

          <div className="riso-settings-row">
            <button
              className="riso-button"
              onClick={handleGenerateRgbSheets}
            >
              Generate RGB Plates
            </button>

            <button
              className="riso-button"
              onClick={handleGenerateCmykSheets}
            >
              Generate (Simulated) CMYK Plates
            </button>
          </div>
        </section>
      )}



      {/* ------------------------------------------------------- */}
      {/* PREVIEW AREA */}
      {/* ------------------------------------------------------- */}
      <section className="riso-section">
        <h2 className="riso-subtitle">Preview</h2>

        {viewMode === 'none' && (
          <p className="riso-empty">Upload one or more images to begin.</p>
        )}

        {/* ORIGINAL IMAGES */}
        {viewMode === 'original' && (
          <div className="riso-grid-4">
            {images.map(img => (
              <div key={img.id} className="riso-card">
                <div className="riso-card-title">{img.name}</div>
                <img
                  src={img.url}
                  alt={img.name}
                  className="riso-original-thumb"
                />
              </div>
            ))}
          </div>
        )}


        {/* CONTACT SHEETS */}
        {viewMode === 'contact' && (
          <div className="riso-grid-4">
            {contactPages.map(pg => (
              <div key={pg.index} className="riso-card">
                <div className="riso-card-title">
                  Contact Page {pg.index} <span className="riso-note">(low-res preview)</span>
                </div>

                <img
                  src={pg.thumb}
                  alt={`contact-thumb-${pg.index}`}
                  className="riso-thumb"
                />

                <button
                  className="riso-button riso-button-download"
                  onClick={() =>
                    triggerDownload(pg.url, `contact-sheet-${pg.index}.png`)
                  }
                >
                  Download Page (full-res)
                </button>
              </div>
            ))}
          </div>
        )}



        {/* ------------------------------------------------------- */}
        {/* RGB VIEW */}
        {/* ------------------------------------------------------- */}
        {viewMode === 'rgb' && (
          <>
          <div className = "riso-flex-row">
            <div className = "riso-sheets-grid-container">
            <h3 className="riso-subsubtitle">RGB Plates</h3>

            <div className="riso-grid-4">
              {rgbSheets.map(sheet => (
                <div key={sheet.pageIndex} className="riso-card">

                  <div className="riso-card-title">
                    RGB Page {sheet.pageIndex}
                  </div>

                  <div className="riso-grid-3">
                    {['R','G','B'].map(ch => (
                      <div key={ch} className="riso-subcard">
                        <div className="riso-subcard-title">
                          {ch} <span className="riso-note">(low-res preview)</span>
                        </div>

                        <img
                          src={sheet.thumbs[ch]}
                          alt={`${ch}-thumb-${sheet.pageIndex}`}
                          className="riso-thumb"
                        />

                        <button
                          className="riso-button riso-button-download"
                          onClick={() =>
                            triggerDownload(
                              sheet[ch],
                              `rgb-page-${sheet.pageIndex}-${ch}.png`
                            )
                          }
                        >
                          Download {ch}
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    className="riso-button riso-button-primary"
                    onClick={() => downloadRgbZipForPage(sheet)}
                  >
                    Download All (ZIP)
                  </button>
                </div>
              ))}
            </div>
              </div>
            {/* MIXER SECTION — only visible in RGB/CMYK views */}
            {renderMixerUI()}
            </div>
          </>
        )}



        {/* ------------------------------------------------------- */}
        {/* CMYK VIEW */}
        {/* ------------------------------------------------------- */}
        {viewMode === 'cmyk' && (
          <>
            <div className = "riso-flex-row">
            <div className = "riso-sheets-grid-container">
            <h3 className="riso-subsubtitle">CMYK Plates</h3>

            <div className="riso-grid-4">
              {cmykSheets.map(sheet => (
                <div key={sheet.pageIndex} className="riso-card">

                  <div className="riso-card-title">
                    CMYK Page {sheet.pageIndex}
                  </div>

                  <div className="riso-grid-4">
                    {['C','M','Y','K'].map(ch => (
                      <div key={ch} className="riso-subcard">
                        <div className="riso-subcard-title">
                          {ch} <span className="riso-note">(low-res preview)</span>
                        </div>

                        <img
                          src={sheet.thumbs[ch]}
                          alt={`${ch}-thumb-${sheet.pageIndex}`}
                          className="riso-thumb"
                        />

                        <button
                          className="riso-button riso-button-download"
                          onClick={() =>
                            triggerDownload(
                              sheet[ch],
                              `cmyk-page-${sheet.pageIndex}-${ch}.png`
                            )
                          }
                        >
                          Download {ch}
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    className="riso-button riso-button-primary"
                    onClick={() => downloadCmykZipForPage(sheet)}
                  >
                    Download All (ZIP)
                  </button>
                </div>
              ))}
            </div>
            </div>
            {/* MIXER SECTION */}
            {renderMixerUI()}
            </div>
          </>
        )}


        {/* ------------------------------------------------------- */}
        {/* MIXED OUTPUTS (beneath RGB or CMYK view) */}
        {/* ------------------------------------------------------- */}
        {mixedSheets.length > 0 && (
          <>
            <h3 className="riso-subsubtitle">Mixed Output Channels</h3>

            <div className="riso-grid-4">
              {mixedSheets.map(pg => (
                <div key={pg.pageIndex} className="riso-card">

                  <div className="riso-card-title">
                    Mixed Page {pg.pageIndex}
                  </div>

                  <div className={`riso-grid-${pg.outputs.length}`}>
                    {pg.outputs.map((o, idx) => (
                      <div key={idx} className="riso-subcard">
                        <div className="riso-subcard-title">
                          {o.label} <span className="riso-note">(low-res preview)</span>
                        </div>

                        <img
                          src={o.thumb}
                          alt={`mixed-${pg.pageIndex}-${idx}`}
                          className="riso-thumb"
                        />

                        <button
                          className="riso-button riso-button-download"
                          onClick={() =>
                            triggerDownload(
                              o.url,
                              `mixed-${pg.pageIndex}-${idx + 1}.png`
                            )
                          }
                        >
                          Download
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    className="riso-button riso-button-primary"
                    onClick={() => downloadMixedZipForPage(pg)}
                  >
                    Download All (ZIP)
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

      </section>
    </main>
  )
}
