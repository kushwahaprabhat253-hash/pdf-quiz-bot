
function cleanEnglish(text) {
  return String(text || '')
    .replace(/\u0000/g, '')
    .replace(/[\u0900-\u097F]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*\/\s*$/, '')
    .trim()
}

export function parseQuestions(text) {
  const questions = []

  const pages = text.split(/--- Page \d+ ---/)

  for (const page of pages) {
    const questionMatch = page.match(
      /(\d{1,3})\.\s*([\s\S]*?)A\)/
    )

    if (!questionMatch) continue

    const number = questionMatch[1]
    const question = cleanEnglish(questionMatch[2])

    const optionA = page.match(/A\)\s*([\s\S]*?)B\)/)
    const optionB = page.match(/B\)\s*([\s\S]*?)C\)/)
    const optionC = page.match(/C\)\s*([\s\S]*?)D\)/)
    const optionD = page.match(/D\)\s*([\s\S]*?)Correct Answer/i)

    const answer = page.match(
      /Correct Answer[\s\S]*?:\s*([A-D])\)/i
    )

    if (optionA && optionB && optionC && optionD) {
      questions.push({
        number,
        question,
        options: {
          A: cleanEnglish(optionA[1]),
          B: cleanEnglish(optionB[1]),
          C: cleanEnglish(optionC[1]),
          D: cleanEnglish(optionD[1]),
        },
        answer: answer ? answer[1] : '',
      })
    }
  }

  return questions
}
