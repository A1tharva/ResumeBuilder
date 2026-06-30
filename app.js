/* ============================================================
   RESUME BUILDER — app.js
   ============================================================
   Architecture Overview
   ─────────────────────
   Data flows in one direction only:
     USER INPUT → update STATE → call renderPreview()

   Three major sections:
   ┌──────────────────────────────────────────────┐
   │ 1. STATE (the single source of truth)        │
   │    All form data lives in the `state` object.│
   │    Never read values directly from DOM.      │
   ├──────────────────────────────────────────────┤
   │ 2. RENDER FUNCTIONS                          │
   │    Read from `state`, write to DOM.          │
   │    Called whenever state changes.            │
   ├──────────────────────────────────────────────┤
   │ 3. EVENT LISTENERS                           │
   │    Respond to user actions, mutate state,    │
   │    then trigger re-render.                   │
   └──────────────────────────────────────────────┘
   ============================================================ */


/* ============================================================
   SECTION 1 — STATE
   ============================================================
   `state` is the single source of truth for the whole app.
   The DOM is only ever written FROM this object, never read.

   Explanation of each field:
   - name, email, phone, summary, skills: plain string values
     mirroring the corresponding form inputs.
   - experience: array of objects. Each object represents one
     job entry. Fields: id (unique key), jobTitle, company,
     duration, description.
   - education: array of objects. Each object represents one
     education entry. Fields: id, degree, institution, year.

   `nextId` is a simple auto-increment counter used to give each
   dynamically created entry a unique id. We need stable ids so
   that removing an item from the middle of the array works
   correctly (array index would shift; a stable id does not).
   ============================================================ */
let nextId = 1;          // auto-incrementing id for entries

const state = {
  name:        '',
  email:       '',
  phone:       '',
  summary:     '',
  skills:      '',

  // Array of experience entry objects
  experience: [],

  // Array of education entry objects
  education:  [],
};


/* ============================================================
   SECTION 2 — RENDER FUNCTIONS
   ============================================================
   All render functions:
   - Take no arguments (they read directly from `state`)
   - Return nothing (they mutate the DOM directly)
   - Are pure in the sense that the same state always produces
     the same visual output.
   ============================================================ */

/* ──────────────────────────────────────────────────────────
   2a. renderPreview()
   The main render function. Rebuilds the entire right-hand
   resume preview from scratch on every state change.
   Performance note: for a resume builder this is fine; we're
   not handling thousands of items, so full re-render is
   simpler and more readable than fine-grained patching.
   ────────────────────────────────────────────────────────── */
function renderPreview() {
  const preview = document.getElementById('resume-preview');

  // If the state is completely empty, show a placeholder prompt
  if (!state.name && !state.email && !state.phone && !state.summary
      && !state.skills && state.experience.length === 0
      && state.education.length === 0) {
    preview.innerHTML = `
      <div class="preview-placeholder">
        <span class="preview-placeholder-icon" aria-hidden="true">✍️</span>
        <p class="preview-placeholder-text">
          Start filling in the form on the left<br>
          and your resume will appear here instantly.
        </p>
      </div>`;
    return;
  }

  // Build up HTML string for the resume. Using template literals
  // keeps the markup readable and avoids DOM fragmentation.
  let html = '';

  /* ── Resume Header (Name + Contact Info) ── */
  html += `<div class="resume-header">`;

  // Name — show placeholder text in muted style if empty
  html += `<h1 class="resume-name">
    ${escHtml(state.name) || '<span style="opacity:0.35">Your Name</span>'}
  </h1>`;

  // Contact row — only render items that have a value
  const contactItems = [];
  if (state.email) {
    contactItems.push(`<span class="resume-contact-item">
      <span aria-hidden="true">✉</span>
      ${escHtml(state.email)}
    </span>`);
  }
  if (state.phone) {
    contactItems.push(`<span class="resume-contact-item">
      <span aria-hidden="true">📞</span>
      ${escHtml(state.phone)}
    </span>`);
  }

  if (contactItems.length > 0) {
    html += `<div class="resume-contact">${contactItems.join('')}</div>`;
  }

  html += `</div>`; // end resume-header

  /* ── Summary Section ── */
  if (state.summary.trim()) {
    html += `
      <div class="resume-section">
        <h2 class="resume-section-title">Summary</h2>
        <p class="resume-body-text">${escHtml(state.summary)}</p>
      </div>`;
  }

  /* ── Skills Section ── */
  if (state.skills.trim()) {
    // Split by comma, trim whitespace, filter empty strings
    const skillChips = state.skills
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(s => `<li class="skill-chip">${escHtml(s)}</li>`)
      .join('');

    if (skillChips) {
      html += `
        <div class="resume-section">
          <h2 class="resume-section-title">Skills</h2>
          <ul class="skills-list">${skillChips}</ul>
        </div>`;
    }
  }

  /* ── Experience Section ── */
  if (state.experience.length > 0) {
    // renderEntries handles the HTML for the entries array
    html += `
      <div class="resume-section">
        <h2 class="resume-section-title">Experience</h2>
        ${renderEntries(state.experience, 'experience')}
      </div>`;
  }

  /* ── Education Section ── */
  if (state.education.length > 0) {
    html += `
      <div class="resume-section">
        <h2 class="resume-section-title">Education</h2>
        ${renderEntries(state.education, 'education')}
      </div>`;
  }

  preview.innerHTML = html;

  // Reflect validation state on the download button
  updateDownloadButtonState();
}


/* ──────────────────────────────────────────────────────────
   2b. renderEntries(entries, type)
   Shared helper that produces HTML for both the experience
   and education arrays. Returns an HTML string.

   `type` is either 'experience' or 'education', which
   determines which fields to render.
   ────────────────────────────────────────────────────────── */
function renderEntries(entries, type) {
  return entries.map(entry => {
    if (type === 'experience') {
      return `
        <div class="resume-entry">
          <div class="resume-entry-header">
            <span class="resume-entry-title">${escHtml(entry.jobTitle) || '<em style="opacity:0.4">Job Title</em>'}</span>
            <span class="resume-entry-duration">${escHtml(entry.duration)}</span>
          </div>
          <div class="resume-entry-subtitle">${escHtml(entry.company)}</div>
          ${entry.description
            ? `<p class="resume-entry-desc">${escHtml(entry.description)}</p>`
            : ''}
        </div>`;
    } else {
      // education
      return `
        <div class="resume-entry">
          <div class="resume-entry-header">
            <span class="resume-entry-title">${escHtml(entry.degree) || '<em style="opacity:0.4">Degree</em>'}</span>
            <span class="resume-entry-duration">${escHtml(entry.year)}</span>
          </div>
          <div class="resume-entry-subtitle">${escHtml(entry.institution)}</div>
        </div>`;
    }
  }).join('');
}


/* ──────────────────────────────────────────────────────────
   2c. renderExperienceForm()
   Re-renders the dynamic experience entry cards in the form
   panel. Called whenever an entry is added or removed.

   Each card contains input fields. We wire the `input` event
   on each field here using data-attributes (data-id, data-field)
   so the handler can find the right entry in state.experience.
   ────────────────────────────────────────────────────────── */
function renderExperienceForm() {
  const container = document.getElementById('experience-entries');

  if (state.experience.length === 0) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = state.experience.map((entry, index) => `
    <div class="entry-card" id="exp-card-${entry.id}">
      <div class="entry-card-header">
        <span class="entry-card-title">Experience ${index + 1}</span>
        <button
          class="btn-remove"
          data-type="experience"
          data-id="${entry.id}"
          aria-label="Remove experience ${index + 1}"
        >✕ Remove</button>
      </div>

      <div class="field-group">
        <label for="exp-jobtitle-${entry.id}" class="field-label">Job Title</label>
        <input
          type="text"
          id="exp-jobtitle-${entry.id}"
          class="field-input"
          placeholder="e.g. Frontend Developer"
          value="${escAttr(entry.jobTitle)}"
          data-type="experience"
          data-id="${entry.id}"
          data-field="jobTitle"
        />
      </div>

      <div class="field-group">
        <label for="exp-company-${entry.id}" class="field-label">Company</label>
        <input
          type="text"
          id="exp-company-${entry.id}"
          class="field-input"
          placeholder="e.g. Google"
          value="${escAttr(entry.company)}"
          data-type="experience"
          data-id="${entry.id}"
          data-field="company"
        />
      </div>

      <div class="field-group">
        <label for="exp-duration-${entry.id}" class="field-label">Duration</label>
        <input
          type="text"
          id="exp-duration-${entry.id}"
          class="field-input"
          placeholder="e.g. Jan 2022 – Mar 2024"
          value="${escAttr(entry.duration)}"
          data-type="experience"
          data-id="${entry.id}"
          data-field="duration"
        />
      </div>

      <div class="field-group">
        <label for="exp-desc-${entry.id}" class="field-label">Description</label>
        <textarea
          id="exp-desc-${entry.id}"
          class="field-input field-textarea"
          placeholder="Brief description of your role and achievements…"
          rows="3"
          data-type="experience"
          data-id="${entry.id}"
          data-field="description"
        >${escHtml(entry.description)}</textarea>
      </div>
    </div>
  `).join('');
}


/* ──────────────────────────────────────────────────────────
   2d. renderEducationForm()
   Same pattern as renderExperienceForm() but for education.
   ────────────────────────────────────────────────────────── */
function renderEducationForm() {
  const container = document.getElementById('education-entries');

  if (state.education.length === 0) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = state.education.map((entry, index) => `
    <div class="entry-card" id="edu-card-${entry.id}">
      <div class="entry-card-header">
        <span class="entry-card-title">Education ${index + 1}</span>
        <button
          class="btn-remove"
          data-type="education"
          data-id="${entry.id}"
          aria-label="Remove education ${index + 1}"
        >✕ Remove</button>
      </div>

      <div class="field-group">
        <label for="edu-degree-${entry.id}" class="field-label">Degree</label>
        <input
          type="text"
          id="edu-degree-${entry.id}"
          class="field-input"
          placeholder="e.g. B.Tech Computer Science"
          value="${escAttr(entry.degree)}"
          data-type="education"
          data-id="${entry.id}"
          data-field="degree"
        />
      </div>

      <div class="field-group">
        <label for="edu-institution-${entry.id}" class="field-label">Institution</label>
        <input
          type="text"
          id="edu-institution-${entry.id}"
          class="field-input"
          placeholder="e.g. IIT Bombay"
          value="${escAttr(entry.institution)}"
          data-type="education"
          data-id="${entry.id}"
          data-field="institution"
        />
      </div>

      <div class="field-group">
        <label for="edu-year-${entry.id}" class="field-label">Year</label>
        <input
          type="text"
          id="edu-year-${entry.id}"
          class="field-input"
          placeholder="e.g. 2019 – 2023"
          value="${escAttr(entry.year)}"
          data-type="education"
          data-id="${entry.id}"
          data-field="year"
        />
      </div>
    </div>
  `).join('');
}


/* ──────────────────────────────────────────────────────────
   2e. updateDownloadButtonState()
   Adds the `ready` CSS class (pulsing glow) to the download
   button when both name and email are filled in. This gives
   the user a visual cue that the form is complete enough to
   export.
   ────────────────────────────────────────────────────────── */
function updateDownloadButtonState() {
  const btn = document.getElementById('btn-download');
  if (state.name.trim() && state.email.trim()) {
    btn.classList.add('ready');
  } else {
    btn.classList.remove('ready');
  }
}


/* ============================================================
   SECTION 3 — VALIDATION
   ============================================================
   validateForm() checks required fields (name + email) and
   shows/hides inline error messages next to those fields.
   Returns `true` if valid, `false` otherwise.

   We deliberately keep validation separate from render so it
   can be called on-demand (when the user clicks Download).
   ============================================================ */
function validateForm() {
  let isValid = true;

  /* ── Validate: Full Name ── */
  const nameInput = document.getElementById('input-name');
  const nameError = document.getElementById('error-name');

  if (!state.name.trim()) {
    nameError.textContent = 'Full Name is required.';
    nameInput.classList.add('input-error');
    isValid = false;
  } else {
    nameError.textContent = '';
    nameInput.classList.remove('input-error');
  }

  /* ── Validate: Email ── */
  const emailInput = document.getElementById('input-email');
  const emailError = document.getElementById('error-email');

  if (!state.email.trim()) {
    emailError.textContent = 'Email is required.';
    emailInput.classList.add('input-error');
    isValid = false;
  } else if (!isValidEmail(state.email)) {
    emailError.textContent = 'Please enter a valid email address.';
    emailInput.classList.add('input-error');
    isValid = false;
  } else {
    emailError.textContent = '';
    emailInput.classList.remove('input-error');
  }

  return isValid;
}

/* Simple email format check using a regular expression */
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}


/* ──────────────────────────────────────────────────────────
   validateAndPrint()
   Called when the user clicks "Download PDF". Runs validation
   first; if it fails, shakes the button and shows errors.
   If valid, triggers window.print() which uses @media print
   CSS rules to render only the clean preview panel.
   ────────────────────────────────────────────────────────── */
function validateAndPrint() {
  const isValid = validateForm();

  if (!isValid) {
    // Visual shake feedback on the button
    const btn = document.getElementById('btn-download');
    btn.classList.add('shake');
    // Remove the shake class after the animation completes so
    // it can be triggered again on future failed attempts
    btn.addEventListener('animationend', () => btn.classList.remove('shake'), { once: true });
    return;
  }

  // All clear — open the print dialog
  window.print();
}


/* ============================================================
   SECTION 4 — EVENT LISTENERS
   ============================================================
   All user interaction is handled here. Each listener:
   1. Reads the new value from the event target
   2. Mutates the relevant field in `state`
   3. Calls the appropriate render function(s)

   We use event delegation on the dynamic entry containers
   rather than attaching individual listeners to each card's
   inputs (because cards are dynamically created and destroyed,
   so listeners attached to them would be recreated every time).
   ============================================================ */

/* ──────────────────────────────────────────────────────────
   Wait for DOM to be ready before wiring listeners.
   ────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {

  /* ── Personal Info Inputs ──
     Each input updates its corresponding state field then
     re-renders the preview. We also clear any validation
     errors on the changed field as the user types.
     ─────────────────────────────────────────────────── */

  document.getElementById('input-name').addEventListener('input', e => {
    state.name = e.target.value;
    // Clear error as the user corrects the field
    if (state.name.trim()) {
      document.getElementById('error-name').textContent = '';
      e.target.classList.remove('input-error');
    }
    renderPreview();
  });

  document.getElementById('input-email').addEventListener('input', e => {
    state.email = e.target.value;
    if (state.email.trim() && isValidEmail(state.email)) {
      document.getElementById('error-email').textContent = '';
      e.target.classList.remove('input-error');
    }
    renderPreview();
  });

  document.getElementById('input-phone').addEventListener('input', e => {
    state.phone = e.target.value;
    renderPreview();
  });

  document.getElementById('input-summary').addEventListener('input', e => {
    state.summary = e.target.value;
    renderPreview();
  });

  document.getElementById('input-skills').addEventListener('input', e => {
    state.skills = e.target.value;
    renderPreview();
  });


  /* ── Add Experience ──
     Creates a new experience object with a unique id and
     empty fields, pushes it to state.experience, then
     re-renders both the form cards and the preview.
     ─────────────────────────────────────────────────── */
  document.getElementById('btn-add-experience').addEventListener('click', () => {
    const newEntry = {
      id:          nextId++,   // stable unique identifier
      jobTitle:    '',
      company:     '',
      duration:    '',
      description: '',
    };
    state.experience.push(newEntry);
    renderExperienceForm();    // update the form cards
    renderPreview();           // update the resume preview
  });


  /* ── Add Education ──
     Same pattern as Add Experience.
     ─────────────────────────────────────────────────── */
  document.getElementById('btn-add-education').addEventListener('click', () => {
    const newEntry = {
      id:          nextId++,
      degree:      '',
      institution: '',
      year:        '',
    };
    state.education.push(newEntry);
    renderEducationForm();
    renderPreview();
  });


  /* ── Event Delegation: Experience Inputs & Remove Buttons ──
     Instead of attaching individual listeners to each card
     (which would be recreated on every renderExperienceForm
     call), we listen on the container and check which element
     was targeted.
     ─────────────────────────────────────────────────── */
  document.getElementById('experience-entries').addEventListener('input', e => {
    const target = e.target;
    // Only handle inputs/textareas with data-type="experience"
    if (target.dataset.type !== 'experience') return;

    const id    = Number(target.dataset.id);     // entry's stable id
    const field = target.dataset.field;          // which field to update

    // Find the entry in the array by its id (not its index!)
    const entry = state.experience.find(exp => exp.id === id);
    if (!entry) return;

    entry[field] = target.value;  // mutate only the relevant field
    renderPreview();              // re-render preview from updated state
  });

  document.getElementById('experience-entries').addEventListener('click', e => {
    const btn = e.target.closest('.btn-remove');
    if (!btn || btn.dataset.type !== 'experience') return;

    const id = Number(btn.dataset.id);
    // Filter out the entry with the matching id — immutable-style
    state.experience = state.experience.filter(exp => exp.id !== id);
    renderExperienceForm();
    renderPreview();
  });


  /* ── Event Delegation: Education Inputs & Remove Buttons ──
     Identical pattern to the experience section above.
     ─────────────────────────────────────────────────── */
  document.getElementById('education-entries').addEventListener('input', e => {
    const target = e.target;
    if (target.dataset.type !== 'education') return;

    const id    = Number(target.dataset.id);
    const field = target.dataset.field;

    const entry = state.education.find(edu => edu.id === id);
    if (!entry) return;

    entry[field] = target.value;
    renderPreview();
  });

  document.getElementById('education-entries').addEventListener('click', e => {
    const btn = e.target.closest('.btn-remove');
    if (!btn || btn.dataset.type !== 'education') return;

    const id = Number(btn.dataset.id);
    state.education = state.education.filter(edu => edu.id !== id);
    renderEducationForm();
    renderPreview();
  });


  /* ── Download PDF Button ──
     Delegates to validateAndPrint() which handles both
     validation feedback and triggering window.print().
     ─────────────────────────────────────────────────── */
  document.getElementById('btn-download').addEventListener('click', validateAndPrint);


  /* ── Initial Render ──
     Render the placeholder preview on page load.
     ─────────────────────────────────────────────────── */
  renderPreview();

}); // end DOMContentLoaded


/* ============================================================
   SECTION 5 — UTILITY FUNCTIONS
   ============================================================
   Small helper functions used throughout the app.
   ============================================================ */

/* ──────────────────────────────────────────────────────────
   escHtml(str)
   Escapes special HTML characters to prevent XSS.
   Must be called on all user-supplied strings before
   inserting them into innerHTML.
   ────────────────────────────────────────────────────────── */
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;')
    .replace(/'/g,  '&#39;');
}

/* ──────────────────────────────────────────────────────────
   escAttr(str)
   Escapes a value for safe use inside an HTML attribute
   (e.g., value="..."). Extends escHtml to also encode
   single quotes and backticks.
   ────────────────────────────────────────────────────────── */
function escAttr(str) {
  if (!str) return '';
  return escHtml(str).replace(/`/g, '&#96;');
}
