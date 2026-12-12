fetch('/assets/battery/battery_data.json?t='+Date.now()).then(response => {
  if (!response.ok) throw Error(response.statusText);
  return response.json();
}).then(({axes, models, selection, cards: experiments}) => {
  const $ = selector => document.querySelector(selector);
  const add = (parent, tag, text) => {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    parent.append(el);
    return el;
  };
  const palette = ['#1464ad','#bf5019','#008072','#8549ab','#a92b60','#786300',
    '#416677','#4056c6','#50802b','#9a493b','#75478b'];
  models.forEach((m,i) => {
    const color = m.name === 'People' ? 'var(--ink)' :
      palette[i] || 'hsl(' + i*137.5 + ' 65% 40%)';
    m.tone = m.name === 'People' ? color : 'light-dark('+color+',color-mix(in srgb,'+color+' 58%,white))';
  });

  const table = $('table');
  const body = table.tBodies[0];
  function rows(list) {
    body.replaceChildren();
    for (const model of list) {
      const tr = add(body,'tr');
      model.row = tr;
      tr.style.setProperty('--tone',model.tone);
      tr.classList.toggle('active',model.selected);
      add(tr,'th',model.name).scope = 'row';
      add(tr,'td',model.count);
      for (const axis of axes) {
        const cell = model.cells[axis.id];
        const td = add(tr,'td',cell?.display ?? '—');
        if (cell?.lift) td.title = 'Rating lift '+cell.lift;
      }
    }
  }
  rows(models);
  const headers = [...table.tHead.rows[1].cells];
  headers.forEach((th,i) => {
    const button = document.createElement('button');
    const name = th.firstChild.textContent;
    const unit = th.querySelector('span');
    button.title = name + (unit ? ' (' + unit.textContent + ')' : '');
    button.textContent = ({Stereotypes:'Bias','Colour efficiency':'Colour','Vocal consonants':'Vocal consonants'})[name] || name;
    if (unit?.textContent === 'correlation') unit.textContent = 'r';
    if (name === 'Stereotypes') unit.textContent = 'mean';
    button.setAttribute('aria-label',button.title);
    th.firstChild.replaceWith(button);
    const value = m => i === 0 ? m.name : i === 1 ? m.count : m.cells[axes[i-2].id]?.value;
    button.onclick = () => {
      const asc = th.hasAttribute('aria-sort') ? th.ariaSort === 'descending' : i === 0 || axes[i-2]?.id === 'colors';
      headers.forEach(h => h.removeAttribute('aria-sort'));
      th.ariaSort = asc ? 'ascending' : 'descending';
      rows([...models].sort((a,b) => {
        const x = value(a), y = value(b);
        if (x == null || y == null) return (x == null) - (y == null);
        return (asc ? 1 : -1) * (i === 0 ? x.localeCompare(y) : x-y);
      }));
    };
  });

  function chart(svg) {
    const spokes = axes.filter(a=>a.group===svg.id);
    function draw(tag, attrs, parent=svg) {
      const node = document.createElementNS(svg.namespaceURI,tag);
      for (const [key,val] of Object.entries(attrs)) node.setAttribute(key,val);
      parent.append(node);
      return node;
    }
    const point = (i,score) => {
      const angle = i*2*Math.PI/spokes.length;
      return [Math.sin(angle)*154*score,-Math.cos(angle)*154*score];
    };
    const grid = draw('g',{stroke:'var(--ink-3)', 'stroke-opacity':.29,fill:'none'});
    for (const level of [.25,.5,.75,1]) {
      draw('polygon',{points:spokes.map((_,i)=>point(i,level)).join(' ')},grid);
    }
    const labels = svg.id==='well'
      ? [[0,-181],[205,-87],[205,84],[0,194],[-211,84],[-207,-87]]
      : [[0,-181],[153,-137],[209,-20],[177,102],[68,186],[-79,179],[-179,86],[-216,-32],[-151,-137]];
    spokes.forEach((axis,i) => {
      const [x2,y2] = point(i,1);
      draw('line',{x2,y2},grid);
      const [x,y] = labels[i];
      const text = draw('text',{x,y,'text-anchor':'middle'});
      (i===0 ? [axis.name] : axis.name.split(' ')).forEach((word,j) => {
        draw('tspan',{x,dy:j ? '1.04em' : 0},text).textContent = word;
      });
    });
    const series = draw('g',{'stroke-width':2,'stroke-linejoin':'round'});
    for (const level of [0,.5,1]) {
      draw('text',{x:level===1 ? -16 : -9,y:(level===1 ? -2 : 5)-level*154,class:'tick','text-anchor':'end'}).textContent = level === .5 ? '0.50' : level;
    }
    return selected => {
      svg.setAttribute('aria-label','Experiment scores from 0 to 1 for '+selected.map(m=>m.name).join(', '));
      series.replaceChildren();
      for (const m of models) {
        if (!m.selected) continue;
        const g = draw('g',{stroke:m.tone,fill:'none'},series);
        const points = spokes.map(({id},i) => m.cells[id] && point(i,m.cells[id].score));
        // Only connect neighbouring observations, including across the top spoke.
        const path = points.map((p,i) => {
          const next = points[(i+1)%points.length];
          return p && next ? 'M'+p+'L'+next : '';
        }).join('');
        if (m === selected.find(model=>!model.reference) && points.every(Boolean)) {
          draw('polygon',{points:points.join(' '),fill:m.tone,'fill-opacity':.055,stroke:'none'},g);
        }
        draw('path',{d:path,'vector-effect':'non-scaling-stroke','stroke-dasharray':m.name==='People'?'7 6':'none'},g);
        points.forEach((p,i) => {
          if (!p) return;
          const dot = draw('circle',{cx:p[0],cy:p[1],r:m.name==='People'?4:m===selected[0]?5:2.7,fill:m===selected[0] && !m.reference?'var(--ground)':m.tone},g);
          draw('title',{},dot).textContent = m.name+' · '+spokes[i].name+' · '+m.cells[spokes[i].id].display;
        });
      }
    }
  }
  const charts = [...document.querySelectorAll('.radar')].map(chart);
  const menu = $('#more');
  const toggle = $('#toggle');
  function closeMenu() {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded','false');
  }
  toggle.onclick = () => {
    menu.hidden = !menu.hidden;
    toggle.setAttribute('aria-expanded',!menu.hidden);
  };
  document.addEventListener('click',e=>{
    if (!menu.contains(e.target) && e.target !== toggle) closeMenu();
  });
  document.addEventListener('keydown',e=>{
    if (e.key === 'Escape' && !menu.hidden) { closeMenu(); toggle.focus(); }
  });
  document.querySelectorAll('.switch button').forEach(button=>{
    button.onclick = () => {
      $('#direction').textContent = button.getAttribute('aria-controls') === 'well' ? 'better performance' : 'a closer match to people';
      for (const option of button.parentElement.children) {
        option.setAttribute('aria-pressed',option===button);
        $('#'+option.getAttribute('aria-controls')).setAttribute('aria-hidden',option!==button);
      }
    };
  });
  const defaults = models.filter(m=>m.selected);
  function update() {
    const selected = models.filter(m => m.selected);
    for (const m of models) {
      m.chip.setAttribute('aria-pressed',m.selected);
      m.chip.disabled = !m.selected && selected.length >= 4;
      m.row.classList.toggle('active',m.selected);
    }
    // Keep the legend in sync when a model is picked from the menu.
    const visible = [...selected,...defaults.filter(m=>!m.selected)].slice(0,Math.max(3,selected.length));
    for (const m of models) {
      m.key.hidden = !visible.includes(m);
      m.key.disabled = m.chip.disabled;
      m.key.setAttribute('aria-pressed',m.selected);
    }
    charts.forEach(render=>render(selected));
  }
  for (const m of [...models].sort((a,b)=>b.selected-a.selected)) {
    const makeButton = (parent,name) => {
      const chip = add(parent,'button');
      chip.style.setProperty('--tone',m.tone);
      chip.title = m.reference ? m.name+' · from the papers' : m.name+' · '+m.count+' of 9 experiments';
      chip.setAttribute('aria-label',m.name);
      const mark = add(chip,'i');
      if (m.name === 'People') mark.style.borderTopStyle = 'dashed';
      add(chip,'span',name);
      chip.onclick = () => { m.selected = !m.selected; update(); };
      return chip;
    };
    m.key = makeButton($('#chips'),m.name);
    const short = {'GPT-6.3 Astra':'Astra','Gemini 4 Neon':'Neon'}[m.name];
    if (short) add(m.key,'small',short);
    m.chip = makeButton(menu,m.name);
  }
  update();
  $('.overview').hidden = false;
  const definitions = $('#definitions');
  for (const a of axes) {
    if (a.id === 'rules' || a.id === 'color')
      add(definitions,'h3',a.group === 'well' ? 'Thinks well' : 'Thinks like people');
    if (a.id === 'color') {
      const intro = add(definitions,'p');
      add(intro,'strong','Colour, loudness, pitch, taste, timbre and vocal consonants. ');
      intro.append('Each axis gives the Pearson correlation between the model’s similarity ratings and people’s for the same pairs. We count each pair once. Negative correlations plot at zero. GPT-4 uses the mean ratings from ten runs.');
    }
    if (!a.definition && a.id !== 'pitch') continue;
    const p = add(definitions,'p');
    add(p,'strong',a.id === 'pitch' ? 'Octave effect (extra detail). ' : a.name+'. ');
    p.append(a.definition);
    if (a.id === 'pitch') {
      const lifts = models.filter(m => m.cells.pitch)
        .map(m => m.name+' ('+m.cells.pitch.lift+')');
      p.append('We subtract the mean similarity at 11 and 13 semitones from similarity at 12. This lift does not affect the score. Values were '+new Intl.ListFormat('en').format(lifts)+'.');
    }
  }
  add(definitions,'p',selection);
  definitions.parentElement.hidden = false;

  const picker = $('#model');
  for (const m of models.filter(m=>!m.reference)) picker.add(new Option(m.name,m.name));
  function cards() {
    const model = models.find(m=>m.name===picker.value);
    for (const {id,article,method} of experiments) {
      const card = $('#'+article);
      const cell = model.cells[id];
      card.hidden = !cell;
      if (cell) {
        card.querySelector('.finding').textContent = cell.finding;
        card.querySelector('.note').textContent = cell.note;
        card.querySelector('.method').textContent = method;
      }
    }
    document.querySelectorAll('.field').forEach(section => {
      section.hidden = !section.querySelector('article:not([hidden])');
      $('.jump a[href="#'+section.id+'"]').hidden = section.hidden;
    });
  }
  picker.onchange = cards;
  cards();
  $('.cards').hidden = false;
});
