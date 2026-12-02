import { supabase } from './supabaseClient'

// हर browser के लिए एक unique ID
export function getClientId() {
  let id = localStorage.getItem('quiz-client-id')

  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('quiz-client-id', id)
  }

  return id
}

// नया Quiz बनाना
export async function createQuiz(title, questions) {
  const cleanText = (value) =>
    String(value ?? '').replace(/\u0000/g, '')

  const cleanQuestions = questions.map((q) => ({
    ...q,
    question_text: cleanText(q.question_text),
    options: Object.fromEntries(
      Object.entries(q.options).map(([key, value]) => [
        key,
        cleanText(value)
      ])
    )
  }))

  const { data, error } = await supabase.rpc('create_quiz', {
    p_title: cleanText(title),
    p_questions: cleanQuestions
  })

  if (error) throw error
  return data
}

// Quiz में Join करना
export async function joinQuiz(roomCode, name) {
  const { data, error } = await supabase.rpc('join_quiz', {
    p_room_code: roomCode,
    p_display_name: name,
    p_client_id: getClientId()
  })

  if (error) throw error
  return data
}

// Quiz की current स्थिति प्राप्त करना
export async function getQuizState(roomCode) {
  const { error: advanceError } = await supabase.rpc(
    'advance_quiz_if_due',
    {
      p_room_code: roomCode
    }
  )

  if (advanceError) throw advanceError

  const { data, error } = await supabase.rpc('get_quiz_state', {
    p_room_code: roomCode
  })

  if (error) throw error
  return data
}

// Answer submit करना
export async function submitAnswer(participantId, questionId, answer) {
  const { data, error } = await supabase.rpc('submit_quiz_answer', {
    p_participant_id: participantId,
    p_question_id: questionId,
    p_selected_option: answer,
    p_client_id: getClientId()
  })

  if (error) throw error
  return data
}

// Host के controls
export async function controlQuiz(roomCode, hostToken, action) {
  const { data, error } = await supabase.rpc('control_quiz', {
    p_room_code: roomCode,
    p_host_token: hostToken,
    p_action: action
  })

  if (error) throw error
  return data
}

// Leaderboard प्राप्त करना
export async function getLeaderboard(roomCode) {
  const { data, error } = await supabase.rpc('get_quiz_leaderboard', {
    p_room_code: roomCode
  })

  if (error) throw error
  return data
}