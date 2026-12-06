import { jsPDF } from 'jspdf';

export function downloadInterviewPdfReport(report) {
  if (!report) return;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed = 40) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const addWrappedText = (text, fontSize = 10, color = [51, 65, 85], style = 'normal') => {
    doc.setFont('helvetica', style);
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(String(text || ''), maxWidth);
    for (const line of lines) {
      ensureSpace(fontSize + 6);
      doc.text(line, margin, y);
      y += fontSize + 5;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('AI Interview Tracker — Performance Report', margin, y);
  y += 22;

  addWrappedText(
    `${report.job_role} | ${report.interview_type} | ${report.difficulty} | Mode: ${report.mode === 'mock' ? 'Mock Interview' : 'Learning'}`,
    10,
    [71, 85, 105]
  );
  addWrappedText(
    `Date: ${(report.completed_at || report.started_at || '').slice(0, 10)}   |   Overall Score: ${report.overall_score ?? 0}%`,
    11,
    [67, 56, 202],
    'bold'
  );
  y += 10;

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  // Summary breakdown
  const summary = report.summary || {};
  if (summary.strengths?.length) {
    addWrappedText('Key Strengths', 12, [15, 23, 42], 'bold');
    summary.strengths.forEach((s) => addWrappedText(`• ${s}`, 10, [5, 150, 105]));
    y += 8;
  }
  if (summary.weaknesses?.length) {
    addWrappedText('Identified Weaknesses & Gaps', 12, [15, 23, 42], 'bold');
    summary.weaknesses.forEach((w) => addWrappedText(`• ${w}`, 10, [185, 28, 28]));
    y += 8;
  }
  if (summary.recommended_improvements?.length) {
    addWrappedText('Recommended Next Improvements', 12, [15, 23, 42], 'bold');
    summary.recommended_improvements.forEach((imp) => addWrappedText(`• ${imp}`, 10, [51, 65, 85]));
    y += 12;
  }

  // Question-wise feedback
  addWrappedText('Question-by-Question Evaluation', 13, [15, 23, 42], 'bold');
  y += 4;

  (report.questions || []).forEach((q, idx) => {
    ensureSpace(90);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;

    const ev = q.evaluation;
    const scoreStr = q.skipped ? 'Skipped (0%)' : `${ev?.total_score ?? 0}%`;
    addWrappedText(`Q${idx + 1}. [${q.topic}] — Score: ${scoreStr}`, 11, [15, 23, 42], 'bold');
    addWrappedText(q.question_text, 10, [30, 41, 59]);

    if (q.user_answer) {
      addWrappedText(`Your Answer: ${q.user_answer}`, 9.5, [71, 85, 105]);
    }
    if (ev && !q.skipped) {
      addWrappedText(
        `Rubric — Technical: ${ev.technical_accuracy}% | Conceptual: ${ev.conceptual_understanding}% | Relevance: ${ev.relevance}% | Clarity: ${ev.clarity_structure}%`,
        9.5,
        [67, 56, 202]
      );
      if (ev.improved_sample_answer) {
        addWrappedText(`Sample Improved Answer: ${ev.improved_sample_answer}`, 9.5, [30, 41, 59]);
      }
    }
    y += 8;
  });

  const safeRole = String(report.job_role || 'interview').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`AI_Interview_Report_${safeRole}_${(report.completed_at || '').slice(0, 10) || 'latest'}.pdf`);
}
