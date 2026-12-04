import { supabase } from './supabaseClient'
function getClientId() {
  let id = localStorage.getItem('anytime-quiz-client-id')

  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('anytime-quiz-client-id', id)
  }

  return id
}

// Create Anytime Quiz - Admin Only
export async function createAnytimeQuiz(title, questions) {
  const cleanText = (value) =>
    String(value ?? '').replace(/\u0000/g, '')

  const cleanQuestions = questions.map((q) => ({
    question_text: cleanText(q.question_text),
    options: Object.fromEntries(
      Object.entries(q.options).map(([key, value]) => [
        key,
        cleanText(value)
      ])
    ),
    correct_option: cleanText(q.correct_option).toUpperCase(),
    explanation: cleanText(q.explanation)
  }))

  const { data, error } = await supabase.rpc(
    'create_anytime_quiz',
    {
      p_title: cleanText(title),
      p_questions: cleanQuestions
    }
  )

  if (error) throw error
  return data
}

// Join Anytime Quiz
export async function joinAnytimeQuiz(quizCode, name) {
  const { data, error } = await supabase.rpc(
    'join_anytime_quiz',
    {
      p_quiz_code: quizCode,
      p_display_name: name,
      p_client_id: getClientId()
    }
  )

  if (error) throw error
  return data
}

// Get Current Question and Timer
export async function getAnytimeQuizState(
  attemptId,
  attemptToken
) {
  const { data, error } = await supabase.rpc(
    'get_anytime_quiz_state',
    {
      p_attempt_id: attemptId,
      p_attempt_token: attemptToken
    }
  )

  if (error) throw error
  return data
}

// Submit Answer
export async function submitAnytimeAnswer(
  attemptId,
  attemptToken,
  questionId,
  selectedOption
) {
  const { data, error } = await supabase.rpc(
    'submit_anytime_answer',
    {
      p_attempt_id: attemptId,
      p_attempt_token: attemptToken,
      p_question_id: questionId,
      p_selected_option: selectedOption
    }
  )

  if (error) throw error
  return data
}

// Get Common Leaderboard
export async function getAnytimeLeaderboard(quizCode) {
  const { data, error } = await supabase.rpc(
    'get_anytime_leaderboard',
    {
      p_quiz_code: quizCode
    }
  )

  if (error) throw error
  return data
}