import { useState } from 'react'
import { Check, X, ListChecks, RotateCcw, Lightbulb } from 'lucide-react'

/** Quiz tab: five MCQs with instant checking, explanations and a score. */
export default function QuizView({ quiz = [] }) {
  const [answers, setAnswers] = useState({})

  if (quiz.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] px-5 py-10 text-center text-sm text-slate-400">
        The model did not return quiz questions for this input. Try generating again with more detail.
      </p>
    )
  }

  const answeredCount = Object.keys(answers).length
  const correctCount = quiz.reduce(
    (total, question, index) => (answers[index] === question.correctIndex ? total + 1 : total),
    0,
  )

  return (
    <div className="animate-fade-up space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
        <p className="flex items-center gap-2 text-sm text-slate-300">
          <ListChecks className="h-4 w-4 text-indigo-300" />
          <span className="font-medium text-white">{quiz.length} questions</span>
          <span className="text-slate-500">
            · {answeredCount} answered · {correctCount} correct
          </span>
        </p>
        {answeredCount > 0 && (
          <button type="button" onClick={() => setAnswers({})} className="ghost-btn px-2.5 py-1.5 text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset quiz
          </button>
        )}
      </div>

      <ol className="space-y-4">
        {quiz.map((question, questionIndex) => {
          const selected = answers[questionIndex]
          const answered = selected !== undefined
          const isCorrect = selected === question.correctIndex

          return (
            <li key={`${question.question}-${questionIndex}`} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
              <div className="flex items-start gap-2.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-indigo-500/20 text-xs font-bold text-indigo-200">
                  {questionIndex + 1}
                </span>
                <p className="text-sm font-medium leading-relaxed text-white sm:text-[15px]">{question.question}</p>
              </div>

              <div className="mt-3 space-y-2">
                {question.options.map((option, optionIndex) => {
                  const isChosen = selected === optionIndex
                  const isAnswer = answered && optionIndex === question.correctIndex

                  let tone = 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-indigo-400/30 hover:bg-white/[0.05]'
                  if (isAnswer) tone = 'border-emerald-400/40 bg-emerald-400/10 text-emerald-100'
                  else if (isChosen && !isCorrect) tone = 'border-rose-400/40 bg-rose-400/10 text-rose-100'

                  return (
                    <button
                      key={optionIndex}
                      type="button"
                      disabled={answered}
                      onClick={() => setAnswers((current) => ({ ...current, [questionIndex]: optionIndex }))}
                      className={`flex w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition disabled:cursor-default ${tone}`}
                    >
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-current/30 text-[11px] font-semibold">
                        {String.fromCharCode(65 + optionIndex)}
                      </span>
                      <span className="flex-1">{option}</span>
                      {isAnswer && <Check className="h-4 w-4 shrink-0 text-emerald-300" />}
                      {isChosen && !isCorrect && <X className="h-4 w-4 shrink-0 text-rose-300" />}
                    </button>
                  )
                })}
              </div>

              {answered && (
                <div
                  className={`animate-fade-up mt-3 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
                    isCorrect
                      ? 'border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-100'
                      : 'border-amber-400/25 bg-amber-400/[0.08] text-amber-100'
                  }`}
                >
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <span className="font-medium">{isCorrect ? 'Correct. ' : 'Not quite. '}</span>
                    {question.explanation}
                  </span>
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
