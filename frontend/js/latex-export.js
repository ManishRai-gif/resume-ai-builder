// latex-export.js — Overleaf merge for resume-ai-builder (drop into frontend/js/)
// Builder form data -> clean ATS LaTeX -> "Open in Overleaf" / Download .tex
// No backend, no DB change, no API key. Existing PDF/Word flow is untouched.

(function (global) {
  'use strict';

  function escapeLatex(value) {
    return String(value == null ? '' : value)
      .replace(/\\/g, '\\textbackslash{}')
      .replace(/([&%$#_{}])/g, '\\$1')
      .replace(/~/g, '\\textasciitilde{}')
      .replace(/\^/g, '\\textasciicircum{}')
      .replace(/--/g, '--');
  }

  function cleanUrl(value) {
    var url = String(value || '').trim();
    if (!url) return '';
    if (!/^https?:\/\//i.test(url) && !/^mailto:/i.test(url)) url = 'https://' + url;
    return url.replace(/([%#])/g, '\\$1');
  }

  function displayUrl(value) {
    return escapeLatex(String(value || '').trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''));
  }

  function bullets(text) {
    var lines = String(text || '')
      .split(/\r?\n|•/)
      .map(function (s) { return s.replace(/^\s*[-*]\s*/, '').trim(); })
      .filter(Boolean);
    if (!lines.length) return '';
    return '\\begin{itemize}\n' + lines.map(function (l) { return '  \\item ' + escapeLatex(l); }).join('\n') + '\n\\end{itemize}\n';
  }

  function heading(left, right) {
    var out = '\\textbf{' + escapeLatex(left) + '}';
    if (right) out += ' \\hfill ' + escapeLatex(right);
    return out + '\\\\\n';
  }

  function section(title, body) {
    if (!body || !String(body).trim()) return '';
    return '\n\\section*{' + escapeLatex(title) + '}\n' + body;
  }

  function generateResumeLatex(data) {
    data = data || {};
    var contacts = [];
    if (data.email) contacts.push('\\href{mailto:' + escapeLatex(data.email) + '}{' + escapeLatex(data.email) + '}');
    if (data.phone) contacts.push(escapeLatex(data.phone));
    if (data.address) contacts.push(escapeLatex(data.address));
    if (data.linkedin) contacts.push('\\href{' + cleanUrl(data.linkedin) + '}{' + displayUrl(data.linkedin) + '}');
    if (data.github) contacts.push('\\href{' + cleanUrl(data.github) + '}{' + displayUrl(data.github) + '}');
    (data.links || []).forEach(function (l) {
      if (l && l.url) contacts.push('\\href{' + cleanUrl(l.url) + '}{' + escapeLatex(l.label || displayUrl(l.url)) + '}');
    });

    var experience = (data.experience || []).map(function (e) {
      var top = [e.role, e.company].filter(Boolean).join(', ');
      var meta = [e.location, e.duration].filter(Boolean).join(' | ');
      return heading(top, meta) + bullets(e.description);
    }).join('\n');

    var projects = (data.projects || []).map(function (p) {
      var links = [];
      if (p.link) links.push('\\href{' + cleanUrl(p.link) + '}{Live}');
      if (p.githubLink) links.push('\\href{' + cleanUrl(p.githubLink) + '}{GitHub}');
      var top = '\\textbf{' + escapeLatex(p.title || 'Project') + '}';
      if (links.length) top += ' \\hfill ' + links.join(' $|$ ');
      return top + '\\\\\n' + bullets(p.description);
    }).join('\n');

    var education = (data.education || []).map(function (e) {
      var left = [e.degree, e.institution].filter(Boolean).join(', ');
      var right = [e.year, e.percentage].filter(Boolean).join(' | ');
      return heading(left, right);
    }).join('');

    var skills = (data.skills || []).filter(Boolean);
    var skillsBody = skills.length ? escapeLatex(skills.join(', ')) + '\n' : '';

    var certifications = (data.certifications || []).map(function (c) {
      var left = [c.name, c.issuer].filter(Boolean).join(' --- ');
      var right = c.date || '';
      var line = heading(left, right);
      if (c.link) line += '\\href{' + cleanUrl(c.link) + '}{Verify credential}\\\\\n';
      return line;
    }).join('');

    return [
      '\\documentclass[11pt,a4paper]{article}',
      '\\usepackage[margin=0.65in]{geometry}',
      '\\usepackage{titlesec}',
      '\\usepackage{enumitem}',
      '\\usepackage{xcolor}',
      '\\usepackage[hidelinks]{hyperref}',
      '\\input{glyphtounicode}',
      '\\pdfgentounicode=1',
      '\\pagestyle{empty}',
      '\\setlength{\\parindent}{0pt}',
      '\\setlength{\\parskip}{4pt}',
      '\\titleformat{\\section}{\\large\\bfseries\\uppercase}{}{0em}{}[\\titlerule]',
      '\\titlespacing{\\section}{0pt}{10pt}{5pt}',
      '\\setlist[itemize]{leftmargin=16pt,itemsep=2pt,topsep=3pt,parsep=0pt}',
      '',
      '\\begin{document}',
      '',
      '\\begin{center}',
      '  {\\LARGE \\textbf{' + escapeLatex(data.fullName || 'Your Name') + '}}\\\\[4pt]',
      data.targetJobTitle || data.jobCategory ? '  ' + escapeLatex(data.targetJobTitle || data.jobCategory) + '\\\\[4pt]' : '',
      '  ' + contacts.join(' $|$ '),
      '\\end{center}',
      section('Summary', data.summary ? escapeLatex(data.summary) + '\n' : ''),
      section('Experience', experience),
      section('Projects', projects),
      section('Education', education),
      section('Skills', skillsBody),
      section('Certifications', certifications),
      '',
      '\\end{document}',
      ''
    ].filter(function (line) { return line !== ''; }).join('\n');
  }

  // Official Overleaf import: POST encoded_snip to https://www.overleaf.com/docs
  // Docs: https://www.overleaf.com/devs
  function openResumeInOverleaf(data) {
    var tex = generateResumeLatex(data);
    var form = document.createElement('form');
    form.method = 'post';
    form.action = 'https://www.overleaf.com/docs';
    form.target = '_blank';
    form.style.display = 'none';

    var snip = document.createElement('input');
    snip.type = 'hidden';
    snip.name = 'encoded_snip';
    snip.value = encodeURIComponent(tex);
    form.appendChild(snip);

    var engine = document.createElement('input');
    engine.type = 'hidden';
    engine.name = 'engine';
    engine.value = 'pdflatex';
    form.appendChild(engine);

    document.body.appendChild(form);
    form.submit();
    form.remove();
  }

  function downloadResumeTex(data) {
    var tex = generateResumeLatex(data);
    var name = String((data && (data.fullName || data.title)) || 'resume')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'resume';
    var blob = new Blob([tex], { type: 'application/x-tex;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name + '.tex';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // Auto-wire builder buttons when present. builder.js stays untouched.
  function wire() {
    if (typeof document === 'undefined') return;
    var overleafBtn = document.getElementById('openOverleafBtn');
    var texBtn = document.getElementById('downloadTexBtn');
    function currentData() {
      return typeof global.collectFormData === 'function' ? global.collectFormData() : {};
    }
    if (overleafBtn) overleafBtn.addEventListener('click', function () { openResumeInOverleaf(currentData()); });
    if (texBtn) texBtn.addEventListener('click', function () { downloadResumeTex(currentData()); });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
    else wire();
  }

  global.generateResumeLatex = generateResumeLatex;
  global.openResumeInOverleaf = openResumeInOverleaf;
  global.downloadResumeTex = downloadResumeTex;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { generateResumeLatex: generateResumeLatex, escapeLatex: escapeLatex };
  }
})(typeof window !== 'undefined' ? window : globalThis);
