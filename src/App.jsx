
import { parseQuestions } from './questionParser'
import { useState, useEffect } from 'react'
import { extractPdfText } from './pdfReader'
import './App.css'

import {
  createQuiz,
  joinQuiz,
  getQuizState,
  submitAnswer,
  controlQuiz,
  getLeaderboard
} from './quizService'

function App() {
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

  // WhatsApp Link से Room Code लेना
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('room')

    if (code) {
      setRoomCode(code.toUpperCase())
      setMode('join')
    }
  }, [])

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

        {/* PDF Upload */}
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

        {/* Multiplayer Quiz */}
        <section className="upload-card">

          <h2>🌐 Multiplayer Quiz</h2>

          {mode === 'solo' && (
            <>
              {questionsList.length > 0 && (
                <button onClick={handleCreateLiveQuiz}>
                  Create Live Quiz & Get Link
                </button>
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

        {/* Solo Quiz */}
        {questionsList.length > 0 && (
          <section className="features">

            {!quizStarted && !quizFinished && (
              <button onClick={startQuiz}>
                Start Quiz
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
