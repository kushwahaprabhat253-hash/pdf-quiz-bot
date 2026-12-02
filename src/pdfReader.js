
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker

export async function extractPdfText(file) {
  try {
    const arrayBuffer = await file.arrayBuffer()
    console.log('File converted to ArrayBuffer')

    const pdf = await pdfjsLib.getDocument({
      data: arrayBuffer,
    }).promise

    console.log('PDF Pages:', pdf.numPages)

    let fullText = ''

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber)
      const content = await page.getTextContent()

      const items = content.items || []

      console.log(
        'PAGE',
        pageNumber,
        items.map(item => item.str || '').join(' | ')
      )

      const pageText = items
        .map(item => item.str || '')
        .join('\n')

      fullText += `\n\n--- Page ${pageNumber} ---\n${pageText}`
    }

    return fullText
  } catch (error) {
    console.error('PDF Reading Error:', error)
    throw new Error('PDF पढ़ने में समस्या आई।')
  }
}
