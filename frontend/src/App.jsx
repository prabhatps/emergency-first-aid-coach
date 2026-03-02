import { useState, useRef, useEffect, useCallback } from 'react'
import { useGeminiLive } from './hooks/useGeminiLive'

const EMERGENCY_COLORS = {
  choking: '#FF6B35',
  cardiac_arrest: '#E63946',
  bleeding: '#C1121F',
  fall_fracture: '#F4A261',
  burn: '#E76F51',
  unconscious: '#9B2226',
  seizure: '#AE2012',
  anaphylaxis: '#BB3E03',
  unknown: '#E63946',
}

const EMERGENCY_LABELS = {
  choking: 'CHOKING',
  cardiac_arrest: 'CARDIAC ARREST',
  bleeding: 'SEVERE BLEEDING',
  fall_fracture: 'FALL / FRACTURE',
  burn: 'BURNS',
  unconscious: 'UNCONSCIOUS',
  seizure: 'SEIZURE',
  anaphylaxis: 'ALLERGIC REACTION',
}

export default function App() {
  const videoRef = useRef(null)
  const cameraStreamRef = useRef(null)
  const [cameraReady, setCameraReady] = useState(false)
  const [cameraError, setCameraError] = useState(null)
  const [showTranscript, setShowTranscript] = useState(false)

  const {
    status,
    transcript,
    currentInstruction,
    emergencyType,
    isAgentSpeaking,
    startSession,
    endSession,
    sendTextMessage,
  } = useGeminiLive()

  const isActive = status === 'connected'
  const isConnecting = status === 'connecting'
  const accentColor = emergencyType ? EMERGENCY_COLORS[emergencyType] : '#E63946'

  // Start camera on load
  useEffect(() => {
    async function initCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: 1280, height: 720 },
          audio: false,
        })
        cameraStreamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
        setCameraReady(true)
      } catch (err) {
        setCameraError('Camera access denied. Please allow camera access and reload.')
      }
    }
    initCamera()
    return () => {
      cameraStreamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const handleStart = useCallback(async () => {
    await startSession(videoRef.current)
  }, [startSession])

  const handleEnd = useCallback(() => {
    endSession()
  }, [endSession])

  return (
    <div style={styles.root}>
      {/* Background camera feed */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={styles.cameraFeed}
      />

      {/* Dark overlay */}
      <div style={{ ...styles.overlay, background: isActive
        ? `linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0.1) 40%, rgba(0,0,0,0.7) 100%)`
        : 'rgba(0,0,0,0.65)'
      }} />

      {/* Main content */}
      <div style={styles.content}>

        {/* ── Header ── */}
        <header style={styles.header}>
          <div style={styles.logoRow}>
            <div style={{ ...styles.pulse, background: isActive ? accentColor : '#666', animation: isActive ? 'pulse 1.5s infinite' : 'none' }} />
            <span style={styles.appName}>FIRST AID COACH</span>
          </div>
          {isActive && emergencyType && (
            <div style={{ ...styles.emergencyBadge, background: accentColor }}>
              {EMERGENCY_LABELS[emergencyType] || 'EMERGENCY ACTIVE'}
            </div>
          )}
        </header>

        {/* ── Idle State ── */}
        {status === 'idle' && (
          <div style={styles.idleContainer}>
            <div style={styles.idleIcon}>🚨</div>
            <h1 style={styles.idleTitle}>Emergency First Aid Coach</h1>
            <p style={styles.idleSubtitle}>
              Point your camera at the emergency.<br />
              Your AI coach will see the situation and guide you through every step.
            </p>

            <div style={styles.emergencyTypes}>
              {['Choking', 'CPR', 'Bleeding', 'Burns', 'Seizures', 'Fractures'].map(t => (
                <span key={t} style={styles.emergencyChip}>{t}</span>
              ))}
            </div>

            {cameraError && (
              <div style={styles.errorBanner}>{cameraError}</div>
            )}

            <button
              style={{ ...styles.startButton, opacity: cameraReady ? 1 : 0.5 }}
              onClick={handleStart}
              disabled={!cameraReady}
            >
              <span style={styles.startIcon}>⚡</span>
              START EMERGENCY SESSION
            </button>

            <p style={styles.disclaimer}>
              Always call 911 first. This app provides supplementary guidance only.
            </p>
          </div>
        )}

        {/* ── Connecting ── */}
        {isConnecting && (
          <div style={styles.centeredMessage}>
            <div style={styles.spinner} />
            <p style={styles.connectingText}>Connecting to Emergency Coach…</p>
          </div>
        )}

        {/* ── Active Session ── */}
        {isActive && (
          <div style={styles.activeContainer}>

            {/* Speaking indicator */}
            {isAgentSpeaking && (
              <div style={styles.speakingIndicator}>
                <div style={styles.waveContainer}>
                  {[...Array(5)].map((_, i) => (
                    <div key={i} style={{ ...styles.wave, animationDelay: `${i * 0.1}s` }} />
                  ))}
                </div>
                <span style={styles.speakingLabel}>COACH SPEAKING</span>
              </div>
            )}

            {/* Current instruction panel */}
            {currentInstruction && (
              <div style={{ ...styles.instructionPanel, borderColor: accentColor }}>
                <div style={{ ...styles.instructionDot, background: accentColor }} />
                <p style={styles.instructionText}>{currentInstruction}</p>
              </div>
            )}

            {/* Quick action buttons */}
            <div style={styles.quickActions}>
              <button style={{ ...styles.quickBtn, borderColor: accentColor }}
                onClick={() => sendTextMessage('Call 911 now')}>
                📞 CALL 911
              </button>
              <button style={{ ...styles.quickBtn, borderColor: accentColor }}
                onClick={() => sendTextMessage("They're not responding")}>
                ❗ NOT RESPONDING
              </button>
              <button style={{ ...styles.quickBtn, borderColor: accentColor }}
                onClick={() => sendTextMessage('Situation is getting worse')}>
                ⬆️ GETTING WORSE
              </button>
              <button style={{ ...styles.quickBtn, borderColor: accentColor }}
                onClick={() => sendTextMessage('EMS has arrived')}>
                🚑 EMS ARRIVED
              </button>
            </div>

            {/* Transcript toggle */}
            <button
              style={styles.transcriptToggle}
              onClick={() => setShowTranscript(v => !v)}
            >
              {showTranscript ? 'Hide' : 'Show'} Transcript
            </button>

            {showTranscript && (
              <div style={styles.transcriptPanel}>
                {transcript.slice(-6).map((msg, i) => (
                  <div key={i} style={{
                    ...styles.transcriptMsg,
                    alignSelf: msg.role === 'agent' ? 'flex-start' : 'flex-end',
                    background: msg.role === 'agent' ? 'rgba(255,255,255,0.15)' : `${accentColor}33`,
                  }}>
                    <span style={styles.transcriptRole}>{msg.role === 'agent' ? '🤖 Coach' : '👤 You'}</span>
                    <span style={styles.transcriptText}>{msg.text}</span>
                  </div>
                ))}
              </div>
            )}

            {/* End session */}
            <button style={styles.endButton} onClick={handleEnd}>
              ✕ End Session
            </button>
          </div>
        )}

        {/* ── Ended State ── */}
        {status === 'ended' && (
          <div style={styles.idleContainer}>
            <div style={styles.idleIcon}>✅</div>
            <h2 style={styles.idleTitle}>Session Ended</h2>
            <p style={styles.idleSubtitle}>
              You did the right thing by seeking help.<br />
              Please ensure medical professionals have been contacted.
            </p>
            <button style={styles.startButton} onClick={() => window.location.reload()}>
              Start New Session
            </button>
          </div>
        )}

        {/* ── Error State ── */}
        {status === 'error' && (
          <div style={styles.idleContainer}>
            <div style={styles.idleIcon}>⚠️</div>
            <h2 style={{ ...styles.idleTitle, color: '#FF6B6B' }}>Connection Error</h2>
            <p style={styles.idleSubtitle}>Unable to connect to the coaching service.</p>
            <button style={styles.startButton} onClick={() => window.location.reload()}>
              Try Again
            </button>
          </div>
        )}

      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@300;400;500;600&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #000; overflow: hidden; }
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(1.3); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        @keyframes wave {
          0%, 100% { height: 8px; }
          50% { height: 24px; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}

const styles = {
  root: {
    position: 'relative',
    width: '100vw',
    height: '100vh',
    overflow: 'hidden',
    fontFamily: "'Inter', sans-serif",
    color: '#fff',
  },
  cameraFeed: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    zIndex: 0,
  },
  overlay: {
    position: 'absolute',
    inset: 0,
    zIndex: 1,
    transition: 'background 0.5s',
  },
  content: {
    position: 'relative',
    zIndex: 2,
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    padding: '20px',
    maxWidth: '480px',
    margin: '0 auto',
  },

  // Header
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '16px',
  },
  logoRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  pulse: {
    width: '12px',
    height: '12px',
    borderRadius: '50%',
  },
  appName: {
    fontFamily: "'Bebas Neue', sans-serif",
    fontSize: '22px',
    letterSpacing: '3px',
    color: '#fff',
  },
  emergencyBadge: {
    padding: '4px 12px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: '700',
    letterSpacing: '2px',
  },

  // Idle
  idleContainer: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    gap: '20px',
    animation: 'fadeIn 0.5s ease',
  },
  idleIcon: {
    fontSize: '64px',
  },
  idleTitle: {
    fontFamily: "'Bebas Neue', sans-serif",
    fontSize: '36px',
    letterSpacing: '2px',
    lineHeight: 1.1,
  },
  idleSubtitle: {
    fontSize: '16px',
    color: 'rgba(255,255,255,0.75)',
    lineHeight: 1.6,
    maxWidth: '320px',
  },
  emergencyTypes: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    justifyContent: 'center',
  },
  emergencyChip: {
    padding: '4px 12px',
    borderRadius: '100px',
    border: '1px solid rgba(255,255,255,0.3)',
    fontSize: '12px',
    color: 'rgba(255,255,255,0.8)',
  },
  errorBanner: {
    background: 'rgba(255,50,50,0.2)',
    border: '1px solid rgba(255,50,50,0.5)',
    borderRadius: '8px',
    padding: '12px 16px',
    fontSize: '14px',
    color: '#FF8888',
    maxWidth: '320px',
  },
  startButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '18px 40px',
    background: '#E63946',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: '700',
    letterSpacing: '2px',
    cursor: 'pointer',
    fontFamily: "'Bebas Neue', sans-serif",
    fontSize: '20px',
    boxShadow: '0 0 30px rgba(230,57,70,0.5)',
    transition: 'transform 0.1s',
  },
  startIcon: {
    fontSize: '20px',
  },
  disclaimer: {
    fontSize: '11px',
    color: 'rgba(255,255,255,0.4)',
    maxWidth: '280px',
    lineHeight: 1.5,
  },

  // Connecting
  centeredMessage: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '20px',
  },
  spinner: {
    width: '48px',
    height: '48px',
    border: '3px solid rgba(255,255,255,0.2)',
    borderTop: '3px solid #E63946',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  connectingText: {
    fontSize: '16px',
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: '1px',
  },

  // Active
  activeContainer: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    gap: '12px',
    animation: 'fadeIn 0.3s ease',
  },
  speakingIndicator: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '8px 16px',
    background: 'rgba(0,0,0,0.5)',
    borderRadius: '100px',
    alignSelf: 'flex-start',
  },
  waveContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '3px',
    height: '24px',
  },
  wave: {
    width: '4px',
    height: '24px',
    background: '#E63946',
    borderRadius: '2px',
    animation: 'wave 0.8s ease-in-out infinite',
  },
  speakingLabel: {
    fontSize: '11px',
    letterSpacing: '2px',
    color: 'rgba(255,255,255,0.7)',
  },
  instructionPanel: {
    background: 'rgba(0,0,0,0.75)',
    borderLeft: '4px solid #E63946',
    borderRadius: '8px',
    padding: '16px 20px',
    display: 'flex',
    gap: '12px',
    alignItems: 'flex-start',
    backdropFilter: 'blur(10px)',
    animation: 'fadeIn 0.3s ease',
  },
  instructionDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    marginTop: '6px',
    flexShrink: 0,
  },
  instructionText: {
    fontSize: '18px',
    lineHeight: 1.5,
    fontWeight: '500',
  },
  quickActions: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
  },
  quickBtn: {
    padding: '12px 8px',
    background: 'rgba(0,0,0,0.6)',
    border: '1px solid',
    borderRadius: '8px',
    color: '#fff',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
    letterSpacing: '0.5px',
    backdropFilter: 'blur(10px)',
  },
  transcriptToggle: {
    background: 'transparent',
    border: '1px solid rgba(255,255,255,0.2)',
    color: 'rgba(255,255,255,0.6)',
    borderRadius: '6px',
    padding: '8px',
    fontSize: '12px',
    cursor: 'pointer',
    alignSelf: 'center',
  },
  transcriptPanel: {
    background: 'rgba(0,0,0,0.7)',
    borderRadius: '12px',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    maxHeight: '200px',
    overflowY: 'auto',
    backdropFilter: 'blur(10px)',
  },
  transcriptMsg: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    padding: '8px 12px',
    borderRadius: '8px',
    maxWidth: '90%',
  },
  transcriptRole: {
    fontSize: '11px',
    color: 'rgba(255,255,255,0.5)',
  },
  transcriptText: {
    fontSize: '14px',
    lineHeight: 1.4,
  },
  endButton: {
    background: 'rgba(255,255,255,0.1)',
    border: '1px solid rgba(255,255,255,0.2)',
    color: 'rgba(255,255,255,0.7)',
    borderRadius: '8px',
    padding: '12px',
    fontSize: '14px',
    cursor: 'pointer',
    marginBottom: '8px',
  },
}
