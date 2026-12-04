
import { parseQuestions } from './questionParser'
import { useState, useEffect, useRef } from 'react'
import { extractPdfText } from './pdfReader'
import './App.css'
import {
  createAnytimeQuiz,
  joinAnytimeQuiz,
  getAnytimeQuizState,
  submitAnytimeAnswer,
  getAnytimeLeaderboard
} from './anytimeQuizService'
import {
  adminLogin,
  checkAdmin,
  adminLogout
} from './authService'

import {
  createQuiz,
  joinQuiz,
  getQuizState,
  submitAnswer,
  controlQuiz,
  getLeaderboard
} from './quizService'

function App() {
    // Admin Login States
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  // Anytime Quiz States
const [anytimeCode, setAnytimeCode] = useState('')
const [anytimeLink, setAnytimeLink] = useState('')
const [anytimeName, setAnytimeName] = useState('')
const [anytimeAttemptId, setAnytimeAttemptId] = useState('')
const [anytimeToken, setAnytimeToken] = useState('')
const [anytimeQuestion, setAnytimeQuestion] = useState(null)
const [anytimeStatus, setAnytimeStatus] = useState('waiting')
const [anytimeTimeLeft, setAnytimeTimeLeft] = useState(30)
const [anytimeSelected, setAnytimeSelected] = useState('')
const [anytimeScore, setAnytimeScore] = useState(0)
const [anytimeTotal, setAnytimeTotal] = useState(0)
const [anytimeTitle, setAnytimeTitle] = useState('')
const [anytimeLeaderboard, setAnytimeLeaderboard] = useState([])
const [anytimeError, setAnytimeError] = useState('')
const [anytimeLoading, setAnytimeLoading] = useState(false) 
const anytimeSubmitLock = useRef(false)
  // PDF और Solo Quiz States
  const [file, setFile] = useState(null)
  const [pdfText, setPdfText] = useState('')
  const [questionsList, setQuestionsList] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [questionCount, setQuestionCount] = useState(0)

  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState('')
  const [score, setScore] = useState(0)
  const [quizStarted, setQuizStarted] = useState(false)
  const [answerSubmitted, setAnswerSubmitted] = useState(false)
  const [quizFinished, setQuizFinished] = useState(false)
  const [timeLeft, setTimeLeft] = useState(30)

  // Multiplayer States
  const [mode, setMode] = useState('solo')
  const [roomCode, setRoomCode] = useState('')
  const [playerName, setPlayerName] = useState('')
  const [participantId, setParticipantId] = useState('')
  const [hostToken, setHostToken] = useState('')

  const [liveQuestion, setLiveQuestion] = useState(null)
  const [liveStatus, setLiveStatus] = useState('waiting')
  const [liveTimeLeft, setLiveTimeLeft] = useState(0)
  const [liveAnswer, setLiveAnswer] = useState('')
  const [liveFeedback, setLiveFeedback] = useState(null)

  const [leaderboard, setLeaderboard] = useState([])
  const [roomLink, setRoomLink] = useState('')
  const [multiplayerError, setMultiplayerError] = useState('')

  // Check Existing Admin Login
  useEffect(() => {
    let mounted = true

    async function verifyAdmin() {
      try {
        const result = await checkAdmin()

        if (mounted) {
          setIsAdmin(result)
        }
      } catch (err) {
        if (mounted) {
          setAuthError(err.message || 'Login check failed')
        }
      } finally {
        if (mounted) {
          setAuthChecked(true)
        }
      }
    }

    verifyAdmin()

    return () => {
      mounted = false
    }
  }, [])
  // Solo Quiz Timer
  useEffect(() => {
    if (!quizStarted || answerSubmitted || quizFinished) return

    if (timeLeft === 0) {
      nextQuestion()
      return
    }

    const timer = setTimeout(() => {
      setTimeLeft(prev => prev - 1)
    }, 1000)

    return () => clearTimeout(timer)
  }, [quizStarted, answerSubmitted, quizFinished, timeLeft])

  // Multiplayer Quiz Polling
  useEffect(() => {
    if (mode !== 'host' && mode !== 'player') return

    refreshLiveQuiz()

    const interval = setInterval(() => {
      refreshLiveQuiz()
    }, 2000)

    return () => clearInterval(interval)
  }, [mode, roomCode])
  useEffect(() => {
  if (
    (mode !== 'host' && mode !== 'player') ||
    liveStatus !== 'live'
  ) return

  const interval = setInterval(() => {
    setLiveTimeLeft((prev) => Math.max(0, prev - 1))
  }, 1000)

  return () => clearInterval(interval)
}, [mode, liveStatus, liveQuestion?.id])

  // New Question आने पर पुराना Answer Reset
  useEffect(() => {
    setLiveAnswer('')
    setLiveFeedback(null)
  }, [liveQuestion?.id])
  // Anytime Quiz Automatic Timeout
useEffect(() => {
  if (
    mode !== 'anytime-player' ||
    anytimeStatus !== 'in_progress' ||
    !anytimeQuestion ||
    anytimeLoading ||
    anytimeSubmitLock.current
  ) return

  if (anytimeTimeLeft <= 0) {
    handleAnytimeAnswer(null)
  }

}, [
  mode,
  anytimeStatus,
  anytimeQuestion,
  anytimeTimeLeft,
  anytimeLoading
])
  // Anytime Quiz Auto Refresh
useEffect(() => {
  if (
    mode !== 'anytime-player' ||
    !anytimeAttemptId ||
    !anytimeToken
  ) return

  let busy = false

  async function refresh() {
    if (busy) return

    busy = true

    try {
      await refreshAnytimeQuiz()
    } finally {
      busy = false
    }
  }

  refresh()

  const interval = setInterval(refresh, 1000)

  return () => clearInterval(interval)

}, [
  mode,
  anytimeAttemptId,
  anytimeToken,
  anytimeCode
])
  // Anytime Quiz Link Detection
useEffect(() => {
  const params = new URLSearchParams(window.location.search)
  const code = params.get('quiz')

  if (code) {
    setAnytimeCode(code.toUpperCase())
    setMode('anytime-join')
  }
}, [])

  // WhatsApp Link से Room Code लेना
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('room')

    if (code) {
      setRoomCode(code.toUpperCase())
      setMode('join')
    }
  }, [])
    // Admin Login Handler
  async function handleAdminLogin(e) {
    e.preventDefault()

    try {
      setAuthLoading(true)
      setAuthError('')

      await adminLogin(adminEmail, adminPassword)

      const result = await checkAdmin()

      if (!result) {
        setAuthError('इस अकाउंट को Admin की अनुमति नहीं है।')
        await adminLogout()
        setIsAdmin(false)
        return
      }

      setIsAdmin(true)
      setAdminPassword('')
    } catch (err) {
      setAuthError(err.message || 'Admin Login failed')
    } finally {
      setAuthLoading(false)
    }
  }

  // Admin Logout Handler
  async function handleAdminLogout() {
    try {
      await adminLogout()
      setIsAdmin(false)
      setAdminEmail('')
      setAdminPassword('')
      setAuthError('')
    } catch (err) {
      setAuthError(err.message || 'Logout failed')
    }
  }

  // PDF Upload
  async function handleUpload(selectedFile) {
    setFile(selectedFile)
    setPdfText('')
    setError('')
    setQuestionsList([])
    setQuestionCount(0)

    setQuizStarted(false)
    setQuizFinished(false)
    setCurrentQuestion(0)
    setSelectedAnswer('')
    setScore(0)
    setAnswerSubmitted(false)

    if (!selectedFile) return

    if (selectedFile.type !== 'application/pdf') {
      setError('कृपया PDF फाइल ही चुनें।')
      return
    }

    setLoading(true)

    try {
      const text = await extractPdfText(selectedFile)
      const questions = parseQuestions(text)

      setPdfText(text)
      setQuestionsList(questions)
      setQuestionCount(questions.length)

      if (!text.trim()) {
        setError('इस PDF में टेक्स्ट नहीं मिला। संभव है यह scanned PDF हो।')
      } else if (questions.length === 0) {
        setError('इस PDF में कोई MCQ नहीं मिला।')
      }
    } catch (err) {
      setError(err.message || 'PDF पढ़ने में समस्या आई।')
    } finally {
      setLoading(false)
    }
  }

  // Solo Quiz Start
  function startQuiz() {
    setCurrentQuestion(0)
    setTimeLeft(30)
    setSelectedAnswer('')
    setScore(0)
    setAnswerSubmitted(false)
    setQuizFinished(false)
    setQuizStarted(true)
  }

  // Solo Answer Check
  function checkAnswer() {
    if (!questionsList[currentQuestion]) return

    const correctAnswer =
      questionsList[currentQuestion].answer?.toUpperCase()

    if (selectedAnswer === correctAnswer) {
      setScore(prev => prev + 1)
    }

    setAnswerSubmitted(true)
  }

  // Solo Next Question
  function nextQuestion() {
    if (currentQuestion < questionsList.length - 1) {
      setCurrentQuestion(prev => prev + 1)
      setTimeLeft(30)
      setSelectedAnswer('')
      setAnswerSubmitted(false)
    } else {
      setQuizStarted(false)
      setQuizFinished(true)
    }
  }
  // Anytime Quiz Answer Submission
async function handleAnytimeAnswer(option) {
  if (
    !anytimeQuestion ||
    anytimeLoading ||
    anytimeSubmitLock.current ||
    anytimeStatus !== 'in_progress'
  ) return

  anytimeSubmitLock.current = true

  try {
    setAnytimeLoading(true)
    setAnytimeError('')

    const result = await submitAnytimeAnswer(
      anytimeAttemptId,
      anytimeToken,
      anytimeQuestion.id,
      option
    )

    setAnytimeScore(result.score)
    setAnytimeStatus(result.status)
    setAnytimeSelected('')

    await refreshAnytimeQuiz()

  } catch (err) {
    setAnytimeError(
      err.message || 'Answer submit नहीं हो पाया।'
    )
  } finally {
    anytimeSubmitLock.current = false
    setAnytimeLoading(false)
  }
}
  // Anytime Quiz State
async function refreshAnytimeQuiz() {
  if (!anytimeAttemptId || !anytimeToken) return

  try {
    const result = await getAnytimeQuizState(
      anytimeAttemptId,
      anytimeToken
    )

    setAnytimeStatus(result.status)
    setAnytimeScore(result.score)
    setAnytimeTotal(result.question_count)

    if (result.status === 'completed') {
      setAnytimeQuestion(null)
      setAnytimeTimeLeft(0)

      const rankings = await getAnytimeLeaderboard(
        anytimeCode
      )

      setAnytimeLeaderboard(rankings || [])
      return
    }

    setAnytimeTitle(result.quiz_title)
    setAnytimeQuestion(result.question)
    setAnytimeTimeLeft(result.time_left)

  } catch (err) {
    setAnytimeError(
      err.message || 'Question load नहीं हो पाया।'
    )
  }
}
  // Anytime Quiz Join
async function handleJoinAnytimeQuiz() {
  try {
    setAnytimeError('')

    if (!anytimeName.trim()) {
      throw new Error('कृपया अपना नाम दर्ज करें।')
    }

    setAnytimeLoading(true)

    const result = await joinAnytimeQuiz(
      anytimeCode,
      anytimeName.trim()
    )

    setAnytimeAttemptId(result.attempt_id)
    setAnytimeToken(result.attempt_token)
    setAnytimeTitle(result.quiz_title)
    setAnytimeTotal(result.question_count)
    setAnytimeScore(result.score)
    setAnytimeStatus(result.status)

    setMode('anytime-player')

  } catch (err) {
    setAnytimeError(
      err.message || 'Quiz Join नहीं हो पाया।'
    )
  } finally {
    setAnytimeLoading(false)
  }
}
  // Anytime Quiz Create
async function handleCreateAnytimeQuiz() {
  try {
    setAnytimeError('')

    if (!isAdmin) {
      throw new Error('Only Admin can create quizzes')
    }

    if (questionsList.length === 0) {
      throw new Error('पहले PDF upload करें।')
    }

    const missingAnswers = questionsList.some(
      q => !['A', 'B', 'C', 'D'].includes(
        q.answer?.toUpperCase()
      )
    )

    if (missingAnswers) {
      throw new Error('कुछ प्रश्नों के सही उत्तर नहीं मिले।')
    }

    setAnytimeLoading(true)

    const formattedQuestions = questionsList.map(q => ({
      question_text: q.question,
      options: q.options,
      correct_option: q.answer.toUpperCase(),
      explanation: q.explanation || ''
    }))

    const result = await createAnytimeQuiz(
      file?.name || 'Anytime Quiz',
      formattedQuestions
    )

    setAnytimeCode(result.quiz_code)

    setAnytimeLink(
      `${window.location.origin}/?quiz=${result.quiz_code}`
    )

  } catch (err) {
    setAnytimeError(
      err.message || 'Anytime Quiz बनाने में समस्या आई।'
    )
  } finally {
    setAnytimeLoading(false)
  }
}

  // Multiplayer Quiz Create
  async function handleCreateLiveQuiz() {
    try {
      setMultiplayerError('')

      if (questionsList.length === 0) {
        setMultiplayerError('पहले PDF upload करो।')
        return
      }

      const missingAnswers = questionsList.some(
        q => !['A', 'B', 'C', 'D'].includes(
          q.answer?.toUpperCase()
        )
      )

      if (missingAnswers) {
        setMultiplayerError(
          'कुछ प्रश्नों के सही उत्तर नहीं मिले। पहले PDF के Answer Key को जाँचें।'
        )
        return
      }

      const formattedQuestions = questionsList.map(q => ({
        question_text: q.question,
        options: q.options,
        correct_option: q.answer.toUpperCase()
      }))

      const result = await createQuiz(
        file?.name || 'PDF Quiz',
        formattedQuestions
      )

      setRoomCode(result.room_code)
      setHostToken(result.host_token)
      setMode('host')

      setRoomLink(
        `${window.location.origin}/?room=${result.room_code}`
      )

      setLiveStatus('waiting')
      setLiveQuestion(null)
      setLeaderboard([])
    } catch (err) {
      setMultiplayerError(
        err.message || 'Quiz बनाने में समस्या आई।'
      )
    }
  }

  // Multiplayer Quiz Join
  async function handleJoinLiveQuiz() {
    try {
      setMultiplayerError('')

      if (!roomCode.trim() || !playerName.trim()) {
        setMultiplayerError('Quiz code और अपना नाम डालें।')
        return
      }

      const result = await joinQuiz(roomCode, playerName)

      setParticipantId(result.participant_id)
      setMode('player')
      setLiveFeedback(null)
      setLiveAnswer('')
    } catch (err) {
      setMultiplayerError(
        err.message || 'Quiz join नहीं हुआ।'
      )
    }
  }

  // Multiplayer Quiz State Refresh
  async function refreshLiveQuiz() {
    if (!roomCode) return

    try {
      const result = await getQuizState(roomCode)

      setLiveStatus(result.status)
      setLiveTimeLeft(result.time_left ?? 0)
      setLiveQuestion(result.question || null)

      if (result.status === 'finished') {
        const scores = await getLeaderboard(roomCode)
        setLeaderboard(scores)
      }
    } catch (err) {
      setMultiplayerError(
        err.message || 'Quiz load नहीं हुआ।'
      )
    }
  }

  // Multiplayer Answer Submit
  async function handleLiveAnswer() {
    try {
      if (!liveQuestion || !liveAnswer || !participantId) return

      setMultiplayerError('')

      const result = await submitAnswer(
        participantId,
        liveQuestion.id,
        liveAnswer
      )

      setLiveFeedback(result)
    } catch (err) {
      setMultiplayerError(
        err.message || 'Answer submit नहीं हुआ।'
      )
    }
  }

  // Host Controls
  async function handleHostControl(action) {
    try {
      setMultiplayerError('')

      await controlQuiz(roomCode, hostToken, action)

      await refreshLiveQuiz()
    } catch (err) {
      setMultiplayerError(
        err.message || 'Host control में समस्या आई।'
      )
    }
  }

  // Quiz Link Copy
  async function copyRoomLink() {
    try {
      await navigator.clipboard.writeText(roomLink)
      alert('Quiz Link Copy हो गया!')
    } catch {
      setMultiplayerError('Link copy नहीं हुआ। इसे manually copy करें।')
    }
  }

  return (
    <div className="app">

      <header className="header">
        <h1>📚 PDF Quiz Bot</h1>
        <p>अपनी PDF को Interactive Quiz में बदलें</p>
      </header>

      <main className="container">
        {mode === 'anytime-join' || mode === 'anytime-player' ? null : !authChecked ? (
  <section className="upload-card">
    <h2>Checking Login...</h2>
  </section>
) : !isAdmin ? (
  <section className="upload-card">
    <h2>🔐 Admin Login</h2>
    <p>Quiz management के लिए Admin Login करें।</p>

    <form onSubmit={handleAdminLogin}>
      <input
        type="email"
        placeholder="Admin Email"
        value={adminEmail}
        onChange={(e) => setAdminEmail(e.target.value)}
        required
      />

      <input
        type="password"
        placeholder="Admin Password"
        value={adminPassword}
        onChange={(e) => setAdminPassword(e.target.value)}
        required
      />

      <button type="submit" disabled={authLoading}>
        {authLoading ? 'Logging in...' : 'Admin Login'}
      </button>
    </form>

    {authError && <p className="error">{authError}</p>}
  </section>
) : (
  <section className="upload-card">
    <h2>🛡️ Admin Panel</h2>
    <p>Admin Login Successful</p>
    <button onClick={handleAdminLogout}>
      Logout
    </button>
  </section>
)}
{/* Anytime Quiz Join Panel */}
{mode === 'anytime-join' && (
  <section className="upload-card">

    <h2>📝 Anytime Quiz</h2>

    <p>अपना नाम दर्ज करके Quiz शुरू करें।</p>

    <input
      type="text"
      placeholder="Enter Your Name"
      value={anytimeName}
      onChange={e => setAnytimeName(e.target.value)}
      maxLength={100}
    />

    <button
      onClick={handleJoinAnytimeQuiz}
      disabled={anytimeLoading || !anytimeName.trim()}
    >
      {anytimeLoading ? 'Joining...' : 'Start Quiz'}
    </button>

    {anytimeError && (
      <p className="error">{anytimeError}</p>
    )}

    <p>⏱️ प्रत्येक प्रश्न के लिए 30 सेकंड</p>

  </section>
)}
{/* Anytime Quiz Player Panel */}
{mode === 'anytime-player' &&
  anytimeStatus === 'in_progress' && (
    <section className="upload-card">

      <h2>{anytimeTitle}</h2>

      <h3>⏱️ Time Left: {anytimeTimeLeft}s</h3>

      <p>Score: {anytimeScore}</p>

      {anytimeQuestion ? (
        <div className="question-card">

          <p>
            Question {anytimeQuestion.question_number}
            {' / '}{anytimeTotal}
          </p>

          <h3>{anytimeQuestion.question_text}</h3>

          {Object.entries(anytimeQuestion.options).map(
            ([key, value]) => (
              <button
                key={key}
                disabled={
                  anytimeLoading || anytimeTimeLeft <= 0
                }
                onClick={() => handleAnytimeAnswer(key)}
              >
                {key}. {value}
              </button>
            )
          )}

        </div>
      ) : (
        <p>Loading Question...</p>
      )}

      {anytimeError && (
        <p className="error">{anytimeError}</p>
      )}

    </section>
)}
{/* Anytime Quiz Result Panel */}
{mode === 'anytime-player' &&
  anytimeStatus === 'completed' && (
    <section className="upload-card">

      <h2>🎉 Quiz Completed!</h2>

      <h3>
        Your Score: {anytimeScore} / {anytimeTotal}
      </h3>

      <p>
        Percentage: {
          anytimeTotal > 0
            ? Math.round((anytimeScore / anytimeTotal) * 100)
            : 0
        }%
      </p>

      <h2>🏆 Leaderboard</h2>

      {anytimeLeaderboard.length === 0 ? (
        <p>Loading Leaderboard...</p>
      ) : (
        anytimeLeaderboard.map((player) => (
          <div
            className="question-card"
            key={player.rank}
          >
            <h3>
              #{player.rank} - {player.name}
            </h3>

            <p>
              Score: {player.score} / {anytimeTotal}
            </p>

            <p>
              Time: {player.time_taken_seconds} seconds
            </p>
          </div>
        ))
      )}

      {anytimeError && (
        <p className="error">{anytimeError}</p>
      )}

    </section>
)}

        {/* PDF Upload */}
        {isAdmin && mode !== 'anytime-join' && mode !== 'anytime-player' && (
        <section className="upload-card">
          <div className="icon">📄</div>

          <h2>Upload Your PDF</h2>
          <p>अपनी MCQ वाली PDF यहाँ चुनें</p>

          <label className="upload-button">
            Choose PDF File

            <input
              type="file"
              accept=".pdf,application/pdf"
              hidden
              onChange={(e) => handleUpload(e.target.files[0])}
            />
          </label>

          {file && (
            <p className="file-name">
              Selected: {file.name}
            </p>
          )}

          {questionCount > 0 && (
            <p>कुल प्रश्न मिले: {questionCount}</p>
          )}

          {loading && <p>⏳ PDF पढ़ी जा रही है...</p>}

          {error && <p className="error">{error}</p>}
        </section>
        )}

        {/* Multiplayer Quiz */}
        {mode !== 'anytime-join' && mode !== 'anytime-player' && (
        <section className="upload-card">

          <h2>🌐 Multiplayer Quiz</h2>

          {mode === 'solo' && (
            <>
              {isAdmin && questionsList.length > 0 && (
                <button onClick={handleCreateLiveQuiz}>
                  Create Live Quiz & Get Link
                </button>
              )}
              {isAdmin && questionsList.length > 0 && (
  <button
    onClick={handleCreateAnytimeQuiz}
    disabled={anytimeLoading}
  >
    {anytimeLoading
      ? 'Creating Quiz...'
      : 'Create Anytime Quiz & Get Link'}
  </button>
)}

{anytimeError && (
  <p className="error">{anytimeError}</p>
)}
{anytimeLink && (
  <div className="question-card">
    <h3>✅ Anytime Quiz Created</h3>

    <p>Quiz Code: {anytimeCode}</p>

    <input
      type="text"
      value={anytimeLink}
      readOnly
    />

    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(anytimeLink)
          alert('Quiz Link Copied!')
        } catch {
          alert('Link को manually copy करें।')
        }
      }}
    >
      Copy Anytime Quiz Link
    </button>

    <a
      href={anytimeLink}
      target="_blank"
      rel="noopener noreferrer"
    >
      Open Quiz
    </a>
  </div>
)}

              <input
                type="text"
                placeholder="Quiz Room Code"
                value={roomCode}
                onChange={(e) =>
                  setRoomCode(e.target.value.toUpperCase())
                }
              />

              <input
                type="text"
                placeholder="अपना नाम लिखें"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
              />

              <button onClick={handleJoinLiveQuiz}>
                Join Quiz
              </button>
            </>
          )}

          {mode === 'join' && (
            <>
              <p>Quiz Code: {roomCode}</p>

              <input
                type="text"
                placeholder="अपना नाम लिखें"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
              />

              <button onClick={handleJoinLiveQuiz}>
                Join Quiz
              </button>
            </>
          )}

          {multiplayerError && (
            <p className="error">{multiplayerError}</p>
          )}

          {roomLink && (
            <div>
              <p>Quiz Link:</p>
              <p>{roomLink}</p>

              <button onClick={copyRoomLink}>
                Copy Quiz Link
              </button>
            </div>
          )}

          {/* Host Panel */}
          {mode === 'host' && (
            <div className="question-card">

              <h2>Host Panel</h2>
              <h3>Room Code: {roomCode}</h3>
              {liveStatus === 'live' && (
  <h2 style={{ color: 'red', fontSize: '28px' }}>
    ⏱️ Time Left: {liveTimeLeft} sec
  </h2>
)}

              <button
                onClick={() => handleHostControl('start')}
                disabled={liveStatus === 'live' || liveStatus === 'finished'}
              >
                Start Quiz
              </button>

              <button
                onClick={() => handleHostControl('next')}
                disabled={liveStatus !== 'live'}
              >
                Next Question
              </button>

              <button
                onClick={() => handleHostControl('finish')}
                disabled={liveStatus === 'finished'}
              >
                Finish Quiz
              </button>

              {liveStatus === 'waiting' && (
                <p>⏳ Quiz शुरू करने के लिए Start दबाएँ।</p>
              )}

              {liveQuestion && (
                <>
                  <h3>
                    Question {liveQuestion.question_number}
                  </h3>

                  <p>{liveQuestion.question_text}</p>
                </>
              )}

              {liveStatus === 'finished' && (
                <>
                  <h3>🏆 Leaderboard</h3>

                  {leaderboard.map(person => (
                    <p key={person.rank}>
                      {person.rank}. {person.name} — {person.score}
                    </p>
                  ))}
                </>
              )}
            </div>
          )}

          {/* Participant Panel */}
          {mode === 'player' && (
            <div className="question-card">

              <h2>Live Quiz</h2>
              {liveStatus === 'live' && (
  <h2 style={{ color: 'red', fontSize: '28px' }}>
    ⏱️ Time Left: {liveTimeLeft} sec
  </h2>
)}

              {liveStatus === 'waiting' && (
                <p>
                  ⏳ Host के Quiz शुरू करने का इंतज़ार करें...
                </p>
              )}

              {liveStatus === 'live' && liveQuestion && (
                <>
                  <h3>
                    Question {liveQuestion.question_number}
                  </h3>

                  <h3>{liveQuestion.question_text}</h3>

                  {['A', 'B', 'C', 'D'].map(option => (
                    <button
                      key={option}
                      disabled={!!liveFeedback}
                      onClick={() => setLiveAnswer(option)}
                      className={
                        liveAnswer === option
                          ? 'correct-option'
                          : 'quiz-option'
                      }
                    >
                      {option}) {liveQuestion.options[option]}
                    </button>
                  ))}

                  {liveAnswer && !liveFeedback && (
                    <button onClick={handleLiveAnswer}>
                      Submit Answer
                    </button>
                  )}

                  {liveFeedback && (
                    <h3>
                      {liveFeedback.is_correct
                        ? 'सही उत्तर! 🎉'
                        : `गलत उत्तर! सही उत्तर: ${liveFeedback.correct_option}`}
                    </h3>
                  )}
                </>
              )}

              {liveStatus === 'finished' && (
                <>
                  <h2>Quiz Finished 🎉</h2>
                  <h3>🏆 Leaderboard</h3>

                  {leaderboard.map(person => (
                    <p key={person.rank}>
                      {person.rank}. {person.name} — {person.score}
                    </p>
                  ))}
                </>
              )}
            </div>
          )}

        </section>
        )}

        {/* Solo Quiz */}
        {/* Solo Quiz */}
{questionsList.length > 0 && mode === 'solo' && (
  <section className="upload-card">
    {!quizStarted && !quizFinished && (
      <button onClick={startQuiz}>
        Start Solo Quiz
      </button>
    )}

            {quizStarted && questionsList[currentQuestion] && (
              <div className="question-card">

                <h3>
                  Question {currentQuestion + 1} of {questionsList.length}
                </h3>

                <p>Score: {score}</p>
                <p>⏱️ Time Left: {timeLeft} seconds</p>

                <h3>
                  {questionsList[currentQuestion].question}
                </h3>

                {['A', 'B', 'C', 'D'].map(option => (
                  <button
                    key={option}
                    disabled={answerSubmitted}
                    onClick={() => setSelectedAnswer(option)}
                    className={
                      selectedAnswer === option
                        ? 'correct-option'
                        : 'quiz-option'
                    }
                  >
                    {option}) {questionsList[currentQuestion].options[option]}
                  </button>
                ))}

                {selectedAnswer && !answerSubmitted && (
                  <button onClick={checkAnswer}>
                    Check Answer
                  </button>
                )}

                {answerSubmitted && (
                  <p>
                    {selectedAnswer ===
                    questionsList[currentQuestion].answer?.toUpperCase()
                      ? 'सही उत्तर! 🎉'
                      : `गलत उत्तर! सही उत्तर: ${questionsList[currentQuestion].answer}`}
                  </p>
                )}

                {answerSubmitted && (
                  <button onClick={nextQuestion}>
                    {currentQuestion < questionsList.length - 1
                      ? 'Next Question'
                      : 'Finish Quiz'}
                  </button>
                )}

              </div>
            )}

            {/* Solo Quiz Result */}
            {quizFinished && (
              <div className="question-card">

                <h2>🎉 Quiz Completed!</h2>

                <h3>Total Questions: {questionsList.length}</h3>
                <h3>Correct Answers: {score}</h3>
                <h3>Wrong Answers: {questionsList.length - score}</h3>

                <h3>
                  Percentage: {
                    ((score / questionsList.length) * 100).toFixed(2)
                  }%
                </h3>

                <button onClick={startQuiz}>
                  Restart Quiz
                </button>

                <h2>Answer Review</h2>

                {questionsList.map((q, index) => (
                  <div className="question-card" key={index}>

                    <h3>
                      Q{q.number}. {q.question}
                    </h3>

                    {['A', 'B', 'C', 'D'].map(option => (
                      <p
                        key={option}
                        className={
                          q.answer?.toUpperCase() === option
                            ? 'correct-option'
                            : 'quiz-option'
                        }
                      >
                        {option}) {q.options[option]}
                      </p>
                    ))}

                    <p>
                      <strong>
                        Correct Answer: {q.answer || 'Not found'}
                      </strong>
                    </p>

                  </div>
                ))}

              </div>
            )}

          </section>
        )}

      </main>

      <footer>PDF Quiz Bot © 2026</footer>

    </div>
  )
}

export default App
