import { renderTitleCanvas } from './HudRenderer.js';

export class OverlayReader {
  constructor(callbacks) {
    this.callbacks = callbacks || {};
    this.rotulo = document.getElementById('rotulo');
    this.tituloCanvas = document.getElementById('titulo-canvas');
    this.tituloSr = document.getElementById('titulo-sr');
    this.cuerpo = document.getElementById('cuerpo');
    this.lista = document.getElementById('lista');
    this.extraPanel = document.getElementById('extra-panel');
    this.statusStrip = null;
    this.studentProfile = null;
    this.articulo = document.getElementById('articulo');
    this.articuloContenido = document.getElementById('articulo-contenido');

    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._typingTimers = [];
    this._currentSection = null;
    this._currentItemId = null;
  }

  _clearTimers() {
    for (const id of this._typingTimers) {
      clearTimeout(id);
      clearInterval(id);
    }
    this._typingTimers = [];
  }

  openSection(section, initialItemId = null) {
    this._clearTimers();
    this._currentSection = section;
    this._currentItemId = null;

    this.rotulo.hidden = false;
    this.rotulo.classList.remove('leyendo');
    this.articulo.hidden = true;
    this.articuloContenido.innerHTML = '';

    this.tituloSr.textContent = section.title;
    renderTitleCanvas(this.tituloCanvas, section.title);

    // Reset clip-path wipe
    this.tituloCanvas.classList.remove('visible');
    this.cuerpo.textContent = '';
    this.lista.innerHTML = '';
    this.lista.classList.remove('listo');
    this.extraPanel.innerHTML = '';
    if (this.statusStrip) {
      this.statusStrip.remove();
      this.statusStrip = null;
    }
    this.rotulo.querySelectorAll('.status-strip').forEach((strip) => strip.remove());
    if (this.studentProfile) {
      this.studentProfile.remove();
      this.studentProfile = null;
    }
    this.rotulo.querySelectorAll('.student-profile').forEach((profile) => profile.remove());

    // Optional status/identity badges (used in About me)
    if (section.statusBadges && section.statusBadges.length) {
      const strip = document.createElement('div');
      strip.className = 'status-strip';
      for (const badge of section.statusBadges) {
        const pill = document.createElement('span');
        pill.className = badge.pulse ? 'status-pill live' : 'status-pill';
        if (badge.pulse) {
          const dot = document.createElement('span');
          dot.className = 'status-dot';
          pill.appendChild(dot);
        }
        const txt = document.createElement('span');
        txt.textContent = badge.text;
        pill.appendChild(txt);
        strip.appendChild(pill);
      }
      this.cuerpo.parentNode.insertBefore(strip, this.cuerpo);
      this.statusStrip = strip;
    }

    // Build list entries (projects / achievements / ideas / external links / actions)
    const entries = this._buildEntries(section);
    const listButtons = [];
    for (const entry of entries) {
      const li = document.createElement('li');
      if (entry.item) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.itemId = entry.item.id;
        btn.dataset.fullText = entry.label;
        btn.textContent = this.reducedMotion ? entry.label : '';
        btn.addEventListener('click', () => this.openItem(entry.item));
        li.appendChild(btn);

        if (entry.subtitle) {
          const sub = document.createElement('span');
          sub.className = 'item-sub';
          sub.textContent = entry.subtitle;
          li.appendChild(sub);
        }
        listButtons.push({ el: btn, text: entry.label });
      } else if (entry.targetSection) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = this.reducedMotion ? entry.label : '';
        btn.addEventListener('click', () => {
          if (this.callbacks.onJumpSection) this.callbacks.onJumpSection(entry.targetSection);
        });
        li.appendChild(btn);
        listButtons.push({ el: btn, text: entry.label });
      } else if (entry.url) {
        const a = document.createElement('a');
        a.href = entry.url;
        if (entry.url.startsWith('http')) {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        }
        a.textContent = this.reducedMotion ? entry.label : '';
        li.appendChild(a);
        if (entry.note) {
          const sub = document.createElement('span');
          sub.className = 'item-sub';
          sub.textContent = entry.note;
          li.appendChild(sub);
        }
        listButtons.push({ el: a, text: entry.label });
      }
      this.lista.appendChild(li);
    }

    // If a section has rich chapters (`items`), render quick action shortcuts & external links
    // as compact 1-bit buttons below so the main list stays scannable above the fold
    if (section.items && section.items.length) {
      for (const act of section.actions || []) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pixel-btn';
        btn.textContent = act.label;
        btn.addEventListener('click', () => {
          if (this.callbacks.onJumpSection) this.callbacks.onJumpSection(act.targetSection);
        });
        this.extraPanel.appendChild(btn);
      }
      for (const lnk of section.links || []) {
        const a = document.createElement('a');
        a.className = 'pixel-btn';
        a.href = lnk.url;
        if (lnk.url.startsWith('http')) {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        }
        a.textContent = lnk.label;
        this.extraPanel.appendChild(a);
      }
    }

    // Extra copy-email button on Contact section
    if (section.email) {
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'pixel-btn';
      copyBtn.textContent = `Copy ${section.email}`;
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(section.email);
          copyBtn.textContent = 'Copied to clipboard ✓';
        } catch {
          copyBtn.textContent = section.email;
        }
        setTimeout(() => {
          copyBtn.textContent = `Copy ${section.email}`;
        }, 2000);
      });
      this.extraPanel.appendChild(copyBtn);
    }

    const studentProfile = this._buildStudentProfile(section.studentProfile);
    if (studentProfile) {
      this.lista.parentNode.insertBefore(studentProfile, this.lista);
      this.studentProfile = studentProfile;
    }

    // Immediate jump if deep-linking directly to a project/achievement/idea
    if (initialItemId && section.items) {
      const match = section.items.find((it) => it.id === initialItemId);
      if (match) {
        this.tituloCanvas.classList.add('visible');
        this.cuerpo.textContent = section.summary;
        for (const item of listButtons) item.el.textContent = item.text;
        this.lista.classList.add('listo');
        this.openItem(match);
        return;
      }
    }

    // Choreograph reveal after camera pan & piece topple settle (~420ms)
    if (this.reducedMotion) {
      this.tituloCanvas.classList.add('visible');
      this.cuerpo.textContent = section.summary;
      this.lista.classList.add('listo');
      return;
    }

    const startTimer = setTimeout(() => {
      this.tituloCanvas.classList.add('visible');
      this._typewriteSequence(section.summary, listButtons);
    }, 380);
    this._typingTimers.push(startTimer);
  }

  _buildStudentProfile(profile) {
    if (!profile || typeof profile !== 'object') return null;

    const rows = [];
    const education = profile.education || {};
    const educationDetails = [education.program, education.institution, education.period]
      .filter((value) => typeof value === 'string')
      .map((value) => value.trim())
      .filter(Boolean);
    if (educationDetails.length) {
      rows.push(['Education', educationDetails.join(' · ')]);
    }

    const categories = [
      ['interests', 'Interests'],
      ['skills', 'Skills'],
      ['goals', 'Goals'],
      ['achievements', 'Achievements'],
    ];
    for (const [key, label] of categories) {
      const values = Array.isArray(profile[key])
        ? profile[key].filter((value) => typeof value === 'string').map((value) => value.trim()).filter(Boolean)
        : [];
      if (values.length) {
        rows.push([label, values.join(' · ')]);
      }
    }
    if (!rows.length) return null;

    const details = document.createElement('div');
    details.className = 'kv-list student-profile';
    for (const [label, value] of rows) {
      const row = document.createElement('div');
      row.className = 'kv-row';

      const key = document.createElement('span');
      key.className = 'kv-key';
      key.textContent = label;

      const content = document.createElement('span');
      content.className = 'kv-val';
      content.textContent = value;

      row.append(key, content);
      details.appendChild(row);
    }
    return details;
  }

  _buildEntries(section) {
    const entries = [];
    if (section.items && section.items.length) {
      for (const item of section.items) {
        entries.push({ label: item.label, subtitle: item.subtitle, item });
      }
      return entries;
    }
    if (section.actions) {
      for (const act of section.actions) {
        entries.push({ label: act.label, targetSection: act.targetSection });
      }
    }
    if (section.links) {
      for (const lnk of section.links) {
        entries.push({
          label: lnk.label,
          url: lnk.url,
          targetSection: lnk.targetSection,
          note: lnk.note,
        });
      }
    }
    return entries;
  }

  _typewriteSequence(summaryText, listButtons) {
    let charIdx = 0;
    const summaryLen = summaryText.length;
    const stepSize = summaryLen > 140 ? 3 : 2;

    const typeSummary = setInterval(() => {
      charIdx = Math.min(summaryLen, charIdx + stepSize);
      this.cuerpo.textContent = summaryText.slice(0, charIdx);
      if (charIdx >= summaryLen) {
        clearInterval(typeSummary);
        this._typewriteList(listButtons, 0);
      }
    }, 16);
    this._typingTimers.push(typeSummary);
  }

  _typewriteList(listButtons, index) {
    if (index >= listButtons.length) {
      this.lista.classList.add('listo');
      return;
    }
    const target = listButtons[index];
    let pos = 0;
    const interval = setInterval(() => {
      pos = Math.min(target.text.length, pos + 3);
      target.el.textContent = target.text.slice(0, pos);
      if (pos >= target.text.length) {
        clearInterval(interval);
        this._typewriteList(listButtons, index + 1);
      }
    }, 14);
    this._typingTimers.push(interval);
  }

  openItem(item) {
    this._currentItemId = item.id;
    this.rotulo.classList.add('leyendo');
    this.articulo.hidden = false;

    const buttons = this.lista.querySelectorAll('button[data-item-id]');
    buttons.forEach((b) => {
      b.classList.toggle('activo', b.dataset.itemId === item.id);
    });

    this.articuloContenido.innerHTML = '';

    const h1 = document.createElement('h1');
    h1.textContent = item.label;
    this.articuloContenido.appendChild(h1);

    const meta = document.createElement('div');
    meta.className = 'articulo-meta';
    if (item.year) {
      const y = document.createElement('span');
      y.className = 'meta-pill';
      y.textContent = item.year;
      meta.appendChild(y);
    }
    if (item.role) {
      const r = document.createElement('span');
      r.className = 'meta-pill';
      r.textContent = item.role;
      meta.appendChild(r);
    }
    if (item.stack) {
      for (const tech of item.stack) {
        const t = document.createElement('span');
        t.className = 'meta-pill';
        t.textContent = tech;
        meta.appendChild(t);
      }
    }
    this.articuloContenido.appendChild(meta);

    for (const block of item.content || []) {
      if (block.type === 'p') {
        const p = document.createElement('p');
        p.textContent = block.text;
        this.articuloContenido.appendChild(p);
      } else if (block.type === 'h2') {
        const h2 = document.createElement('h2');
        h2.textContent = block.text;
        this.articuloContenido.appendChild(h2);
      } else if (block.type === 'ul') {
        const ul = document.createElement('ul');
        for (const liText of block.items) {
          const li = document.createElement('li');
          li.textContent = liText;
          ul.appendChild(li);
        }
        this.articuloContenido.appendChild(ul);
      } else if (block.type === 'callout') {
        const box = document.createElement('blockquote');
        box.className = 'articulo-callout';
        if (block.label) {
          const lbl = document.createElement('span');
          lbl.className = 'callout-label';
          lbl.textContent = block.label;
          box.appendChild(lbl);
        }
        const txt = document.createElement('p');
        txt.textContent = block.text;
        box.appendChild(txt);
        this.articuloContenido.appendChild(box);
      } else if (block.type === 'timeline') {
        const tl = document.createElement('div');
        tl.className = 'articulo-timeline';
        for (const entry of block.entries || []) {
          const row = document.createElement('div');
          row.className = 'timeline-entry';

          const period = document.createElement('div');
          period.className = 'timeline-period';
          period.textContent = entry.period;
          row.appendChild(period);

          const title = document.createElement('div');
          title.className = 'timeline-title';
          title.textContent = entry.title;
          row.appendChild(title);

          if (entry.org) {
            const org = document.createElement('div');
            org.className = 'timeline-org';
            org.textContent = entry.org;
            row.appendChild(org);
          }

          if (entry.points && entry.points.length) {
            const ul = document.createElement('ul');
            for (const pt of entry.points) {
              const li = document.createElement('li');
              li.textContent = pt;
              ul.appendChild(li);
            }
            row.appendChild(ul);
          }
          tl.appendChild(row);
        }
        this.articuloContenido.appendChild(tl);
      } else if (block.type === 'skillGrid') {
        const grid = document.createElement('div');
        grid.className = 'skill-grid';
        for (const group of block.groups || []) {
          const card = document.createElement('div');
          card.className = 'skill-card';
          const cat = document.createElement('div');
          cat.className = 'skill-cat';
          cat.textContent = group.category;
          card.appendChild(cat);

          const chips = document.createElement('div');
          chips.className = 'skill-chips';
          for (const skill of group.items || []) {
            const chip = document.createElement('span');
            chip.className = 'skill-chip';
            chip.textContent = skill;
            chips.appendChild(chip);
          }
          card.appendChild(chips);
          grid.appendChild(card);
        }
        this.articuloContenido.appendChild(grid);
      } else if (block.type === 'kvList') {
        const dl = document.createElement('div');
        dl.className = 'kv-list';
        for (const r of block.rows || []) {
          const row = document.createElement('div');
          row.className = 'kv-row';
          const k = document.createElement('span');
          k.className = 'kv-key';
          k.textContent = r.key;
          const v = document.createElement('span');
          v.className = 'kv-val';
          v.textContent = r.value;
          row.appendChild(k);
          row.appendChild(v);
          dl.appendChild(row);
        }
        this.articuloContenido.appendChild(dl);
      }
    }

    if (item.liveUrl || item.repoUrl) {
      const linksWrap = document.createElement('div');
      linksWrap.className = 'articulo-links';
      if (item.liveUrl) {
        const live = document.createElement('a');
        live.className = 'pixel-btn';
        live.href = item.liveUrl;
        live.target = '_blank';
        live.rel = 'noopener noreferrer';
        live.textContent = 'Live Demo ↗';
        linksWrap.appendChild(live);
      }
      if (item.repoUrl) {
        const repo = document.createElement('a');
        repo.className = 'pixel-btn';
        repo.href = item.repoUrl;
        repo.target = '_blank';
        repo.rel = 'noopener noreferrer';
        repo.textContent = 'Source Code ↗';
        linksWrap.appendChild(repo);
      }
      this.articuloContenido.appendChild(linksWrap);
    }

    this.articulo.scrollTop = 0;

    if (this.callbacks.onReadingChange) {
      this.callbacks.onReadingChange(true, this._currentSection?.id, item.id);
    }
  }

  closeItem() {
    if (!this._currentItemId) return;
    this._currentItemId = null;
    this.rotulo.classList.remove('leyendo');
    this.articulo.hidden = true;
    this.lista.querySelectorAll('button[data-item-id]').forEach((b) => b.classList.remove('activo'));
    if (this.callbacks.onReadingChange) {
      this.callbacks.onReadingChange(false, this._currentSection?.id, null);
    }
  }

  closeSection() {
    this._clearTimers();
    this._currentSection = null;
    this._currentItemId = null;
    this.rotulo.classList.remove('leyendo');
    this.rotulo.hidden = true;
    this.articulo.hidden = true;
    this.tituloCanvas.classList.remove('visible');
    if (this.statusStrip) {
      this.statusStrip.remove();
      this.statusStrip = null;
    }
    this.rotulo.querySelectorAll('.status-strip').forEach((strip) => strip.remove());
    if (this.studentProfile) {
      this.studentProfile.remove();
      this.studentProfile = null;
    }
    this.rotulo.querySelectorAll('.student-profile').forEach((profile) => profile.remove());
  }
}
