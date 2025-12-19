
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, PartId, DigestivePart, SelfAssessment, GameResult } from './types';
import { DIGESTIVE_PARTS, LIKERT_LABELS } from './constants';
import { generateDescription, generateSpeech, decodeAudioData } from './services/geminiService';
import { 
  Play, 
  CheckCircle2, 
  XCircle, 
  ChevronRight, 
  Download, 
  Award, 
  Activity, 
  Volume2, 
  Loader2,
  FileText,
  User,
  GraduationCap
} from 'lucide-react';
import { jsPDF } from 'jspdf';

// Helper function to shuffle array
const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(AppState.START);
  const [shuffledParts, setShuffledParts] = useState<DigestivePart[]>([]);
  const [currentPartIndex, setCurrentPartIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [description, setDescription] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  
  // Student Information
  const [studentName, setStudentName] = useState('');
  const [studentClass, setStudentClass] = useState('');

  const [assessment, setAssessment] = useState<SelfAssessment>({
    contentKnowledge: 3,
    englishReading: 3,
    englishWriting: 3,
    englishListening: 3,
    englishSpeaking: 3,
  });

  const audioContextRef = useRef<AudioContext | null>(null);

  const startNextRound = useCallback(async (partsSource?: DigestivePart[], indexOverride?: number) => {
    const parts = partsSource || shuffledParts;
    const index = indexOverride !== undefined ? indexOverride : currentPartIndex;

    if (index >= parts.length) {
      setState(AppState.ASSESSMENT);
      return;
    }

    setIsLoading(true);
    setIsCorrect(null);
    setState(AppState.GUESSING);
    
    try {
      const part = parts[index];
      const desc = await generateDescription(part.englishTerm);
      setDescription(desc);
      const audio = await generateSpeech(desc);
      setAudioBase64(audio);
      playAudio(audio);
    } catch (error) {
      console.error("Error generating content:", error);
      alert("Failed to load content. Check your API key or connection.");
    } finally {
      setIsLoading(false);
    }
  }, [shuffledParts, currentPartIndex]);

  const handleStartGame = () => {
    const newShuffled = shuffleArray(DIGESTIVE_PARTS);
    setShuffledParts(newShuffled);
    setCurrentPartIndex(0);
    setScore(0);
    startNextRound(newShuffled, 0);
  };

  const playAudio = async (base64: string) => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      const ctx = audioContextRef.current;
      
      const binaryString = atob(base64);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      
      const audioBuffer = await decodeAudioData(bytes, ctx, 24000, 1);
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      source.start();
    } catch (e) {
      console.error("Audio playback error:", e);
    }
  };

  const handleGuess = (id: PartId) => {
    const correct = id === shuffledParts[currentPartIndex].id;
    setIsCorrect(correct);
    if (correct) setScore(prev => prev + 1);
    setState(AppState.FEEDBACK);
  };

  const downloadTxt = () => {
    const content = `BioCLIL SelfAssessment on Digestive System - Report
--------------------------------------------------
Student: ${studentName}
Class: ${studentClass}
Date: ${new Date().toLocaleDateString()}

Quiz Score: ${score} / ${DIGESTIVE_PARTS.length}

Self-Assessment Results (1-5 Scale):
- Content Knowledge: ${assessment.contentKnowledge}
- English Reading: ${assessment.englishReading}
- English Writing: ${assessment.englishWriting}
- English Listening: ${assessment.englishListening}
- English Speaking: ${assessment.englishSpeaking}
`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BioCLIL_Report_${studentName.replace(/\s+/g, '_')}.txt`;
    a.click();
  };

  const downloadPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(22);
    doc.setTextColor(30, 58, 138); // Indigo 900
    doc.text('BioCLIL SelfAssessment Report', 10, 20);
    
    doc.setFontSize(14);
    doc.setTextColor(0, 0, 0);
    doc.text(`Student: ${studentName}`, 10, 35);
    doc.text(`Class: ${studentClass}`, 10, 42);
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 10, 49);

    doc.line(10, 55, 200, 55);
    
    doc.setFontSize(16);
    doc.text(`Digestive System Quiz Results`, 10, 65);
    doc.setFontSize(14);
    doc.text(`Final Score: ${score} out of ${DIGESTIVE_PARTS.length}`, 15, 75);
    
    doc.setFontSize(16);
    doc.text('Self-Assessment (Scale 1-5)', 10, 95);
    doc.setFontSize(14);
    doc.text(`- Digestive System Content: ${assessment.contentKnowledge}`, 15, 105);
    doc.text(`- English Skills (Reading): ${assessment.englishReading}`, 15, 115);
    doc.text(`- English Skills (Writing): ${assessment.englishWriting}`, 15, 125);
    doc.text(`- English Skills (Listening): ${assessment.englishListening}`, 15, 135);
    doc.text(`- English Skills (Speaking): ${assessment.englishSpeaking}`, 15, 145);
    
    doc.setFontSize(10);
    doc.setTextColor(150, 150, 150);
    doc.text(`Generated by BioCLIL System`, 10, 165);
    doc.save(`BioCLIL_Report_${studentName.replace(/\s+/g, '_')}.pdf`);
  };

  const isFormValid = studentName.trim() !== '' && studentClass.trim() !== '';

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 p-4 md:p-8 flex flex-col items-center">
      <header className="max-w-4xl w-full mb-8 text-center">
        <h1 className="text-4xl font-extrabold text-indigo-900 mb-2 flex items-center justify-center gap-2">
          <Activity className="text-pink-500" />
          BioCLIL SelfAssessment
        </h1>
        <p className="text-indigo-600 font-medium">Digestive System Module</p>
      </header>

      <main className="max-w-2xl w-full bg-white rounded-3xl shadow-xl p-6 md:p-10 transition-all duration-300">
        
        {state === AppState.START && (
          <div className="text-center space-y-6">
            <div className="bg-indigo-50 p-6 rounded-2xl text-left space-y-4">
              <h2 className="text-2xl font-bold text-indigo-800 text-center">Student Information</h2>
              
              <div className="space-y-4">
                <div className="relative">
                  <User className="absolute left-3 top-3 text-indigo-400 w-5 h-5" />
                  <input 
                    type="text" 
                    placeholder="Full Name (with surname initial)"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 border-2 border-indigo-100 rounded-xl focus:border-indigo-500 focus:outline-none transition-all"
                  />
                </div>
                <div className="relative">
                  <GraduationCap className="absolute left-3 top-3 text-indigo-400 w-5 h-5" />
                  <input 
                    type="text" 
                    placeholder="Class (e.g., 3A)"
                    value={studentClass}
                    onChange={(e) => setStudentClass(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 border-2 border-indigo-100 rounded-xl focus:border-indigo-500 focus:outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            <button 
              onClick={() => isFormValid && handleStartGame()}
              disabled={!isFormValid}
              className={`group flex items-center gap-3 px-8 py-4 rounded-full font-bold text-lg shadow-lg transition-all mx-auto ${
                isFormValid 
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white hover:shadow-xl' 
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              Start Assessment
              <Play className={isFormValid ? "group-hover:translate-x-1 transition-transform" : ""} />
            </button>
          </div>
        )}

        {state === AppState.GUESSING && (
          <div className="space-y-8">
            <div className="flex justify-between items-center mb-4">
              <span className="bg-indigo-100 text-indigo-700 px-4 py-1 rounded-full font-bold text-sm">
                Part {currentPartIndex + 1} of {shuffledParts.length}
              </span>
              <div className="text-right">
                <p className="text-xs text-slate-400 font-bold uppercase">{studentName} - {studentClass}</p>
                <span className="font-bold text-indigo-900">Score: {score}</span>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center py-10 border-2 border-dashed border-indigo-200 rounded-3xl bg-slate-50">
              {isLoading ? (
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="animate-spin text-indigo-600 w-12 h-12" />
                  <p className="text-slate-500 font-medium italic animate-pulse">Generating description and audio...</p>
                </div>
              ) : (
                <div className="text-center space-y-6 px-4">
                  <div className="w-24 h-24 bg-indigo-600 rounded-full flex items-center justify-center shadow-lg mx-auto">
                    <Volume2 className="text-white w-12 h-12" />
                  </div>
                  <p className="text-indigo-900 font-bold text-xl">Listen to the description</p>
                  <p className="text-slate-500 text-sm italic">Identify the part being described</p>
                  <button 
                    onClick={() => audioBase64 && playAudio(audioBase64)}
                    className="text-indigo-600 hover:text-indigo-800 underline font-medium text-sm"
                  >
                    Replay Audio
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {DIGESTIVE_PARTS.map((part) => (
                <button
                  key={part.id}
                  disabled={isLoading}
                  onClick={() => handleGuess(part.id as PartId)}
                  className="bg-white border-2 border-slate-200 hover:border-indigo-500 hover:bg-indigo-50 text-indigo-900 font-bold py-4 px-4 rounded-xl transition-all disabled:opacity-50 text-center"
                >
                  {part.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {state === AppState.FEEDBACK && (
          <div className="space-y-8">
            <div className={`p-6 rounded-3xl text-center ${isCorrect ? 'bg-green-100' : 'bg-red-100'}`}>
              <div className="flex justify-center mb-4">
                {isCorrect ? <CheckCircle2 className="text-green-600 w-16 h-16" /> : <XCircle className="text-red-600 w-16 h-16" />}
              </div>
              <h2 className={`text-3xl font-black mb-2 ${isCorrect ? 'text-green-800' : 'text-red-800'}`}>
                {isCorrect ? 'Correct!' : 'Incorrect'}
              </h2>
              <p className="text-slate-700 font-medium">
                The term was: <span className="font-bold underline">{shuffledParts[currentPartIndex].label}</span>
              </p>
            </div>

            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
              <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-3">English Description</h3>
              <p className="text-slate-700 leading-relaxed italic">"{description}"</p>
            </div>

            <button 
              onClick={() => {
                const nextIndex = currentPartIndex + 1;
                setCurrentPartIndex(nextIndex);
                startNextRound(undefined, nextIndex);
              }}
              className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl font-bold text-lg shadow-md transition-all"
            >
              {currentPartIndex + 1 === shuffledParts.length ? 'Final Step: Self-Assessment' : 'Next Word'}
              <ChevronRight />
            </button>
          </div>
        )}

        {state === AppState.ASSESSMENT && (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-indigo-900">Self-Assessment</h2>
              <p className="text-slate-500 italic">How do you rate your skills? (1-5)</p>
            </div>

            {[
              { id: 'contentKnowledge', label: 'Digestive System Knowledge' },
              { id: 'englishListening', label: 'English: Listening' },
              { id: 'englishSpeaking', label: 'English: Speaking' },
              { id: 'englishReading', label: 'English: Reading' },
              { id: 'englishWriting', label: 'English: Vocabulary' },
            ].map((skill) => (
              <div key={skill.id} className="space-y-2">
                <label className="text-sm font-bold text-slate-700">{skill.label}</label>
                <div className="flex justify-between items-center bg-slate-50 p-2 rounded-2xl">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      onClick={() => setAssessment(prev => ({ ...prev, [skill.id]: num }))}
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all ${
                        assessment[skill.id as keyof SelfAssessment] === num 
                          ? 'bg-indigo-600 text-white shadow-lg scale-110' 
                          : 'bg-white text-slate-400 border border-slate-200 hover:bg-indigo-50'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            <button 
              onClick={() => setState(AppState.SUMMARY)}
              className="w-full mt-6 bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl font-bold text-lg shadow-md transition-all"
            >
              Finish & Generate Report
            </button>
          </div>
        )}

        {state === AppState.SUMMARY && (
          <div className="text-center space-y-8">
            <div className="relative inline-block">
              <div className="absolute -inset-1 bg-indigo-500 rounded-full blur opacity-30 animate-pulse"></div>
              <div className="relative bg-white p-8 rounded-full border-4 border-indigo-100 flex flex-col items-center justify-center w-48 h-48 mx-auto">
                <Award className="text-yellow-500 w-12 h-12 mb-1" />
                <span className="text-4xl font-black text-indigo-900">{score}</span>
                <span className="text-slate-400 font-bold text-sm">/ {DIGESTIVE_PARTS.length}</span>
              </div>
            </div>

            <div className="bg-indigo-50 p-4 rounded-xl">
              <p className="text-indigo-900 font-bold">{studentName}</p>
              <p className="text-indigo-600 text-sm">{studentClass}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button 
                onClick={downloadTxt}
                className="flex items-center justify-center gap-3 bg-white border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50 px-6 py-4 rounded-2xl font-bold transition-all"
              >
                <FileText />
                Download TXT
              </button>
              <button 
                onClick={downloadPdf}
                className="flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-4 rounded-2xl font-bold shadow-lg transition-all"
              >
                <Download />
                Download PDF
              </button>
            </div>

            <div className="pt-6 border-t border-slate-100">
              <button 
                onClick={() => {
                  setScore(0);
                  setCurrentPartIndex(0);
                  setState(AppState.START);
                }}
                className="text-slate-400 hover:text-indigo-600 font-bold uppercase text-xs tracking-widest transition-all"
              >
                Restart Session
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="mt-8 text-slate-400 text-xs text-center max-w-2xl">
        <p>© 2024 BioCLIL Digestive System Learning Module.</p>
        <p className="mt-1">Powered by Google Gemini AI</p>
      </footer>
    </div>
  );
};

export default App;
