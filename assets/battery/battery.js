fetch('/assets/battery/battery_data.json?t='+Date.now()).then(response => {
  if (!response.ok) throw Error(response.statusText);
  return response.json();
}).then(({axes, models, selection}) => {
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
    m.count = Object.keys(m.cells).length;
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
  const headers = [...table.tHead.rows[0].cells];
  headers.forEach((th,i) => {
    const button = document.createElement('button');
    button.textContent = th.firstChild.textContent;
    th.firstChild.replaceWith(button);
    const value = m => i === 0 ? m.name : i === 1 ? m.count : m.cells[axes[i-2].id]?.value;
    button.onclick = () => {
      const asc = th.hasAttribute('aria-sort') ? th.ariaSort === 'descending' : i === 0;
      headers.forEach(h => h.removeAttribute('aria-sort'));
      th.ariaSort = asc ? 'ascending' : 'descending';
      rows([...models].sort((a,b) => {
        const x = value(a), y = value(b);
        if (x == null || y == null) return (x == null) - (y == null);
        return (asc ? 1 : -1) * (i === 0 ? x.localeCompare(y) : x-y);
      }));
    };
  });

  // Keep the commonly measured axes adjacent so partial series form visible arcs.
  const spokes = ['gambles','senses','colors','teaching','numbers','advice','associations','rules','grammar']
    .map(id => axes.find(a => a.id === id));
  const svg = $('#radar');
  function draw(tag, attrs, parent=svg) {
    const node = document.createElementNS(svg.namespaceURI,tag);
    for (const [key,val] of Object.entries(attrs)) node.setAttribute(key,val);
    parent.append(node);
    return node;
  }
  const point = (i,score) => {
    const angle = i*2*Math.PI/spokes.length;
    return [Math.sin(angle)*174*score,-Math.cos(angle)*174*score];
  };
  const grid = draw('g',{stroke:'var(--ink-3)', 'stroke-opacity':.45,fill:'none'});
  for (const level of [.25,.5,.75,1]) {
    draw('polygon',{points:spokes.map((_,i)=>point(i,level)).join(' ')},grid);
  }
  const labels = [[0,-201],[140,-158],[235,-38],[199,113],[75,197],
    [-75,197],[-217,113],[-235,-31],[-145,-158]];
  spokes.forEach((axis,i) => {
    const [x2,y2] = point(i,1);
    draw('line',{x2,y2},grid);
    const [x,y] = labels[i];
    const text = draw('text',{x,y,'text-anchor':'middle'});
    axis.name.split(' ').forEach((word,j) => {
      draw('tspan',{x,dy:j ? '1.04em' : 0},text).textContent = word;
    });
  });
  const series = draw('g',{'stroke-width':3.5,'stroke-linejoin':'round'});
  for (const level of [0,.5,1]) {
    draw('text',{x:level===1 ? -16 : -9,y:5-level*174,class:'tick','text-anchor':'end'}).textContent = level === .5 ? '0.50' : level;
  }
  function update() {
    const selected = models.filter(m => m.selected);
    svg.setAttribute('aria-label','Experiment scores from 0 to 1 for '+selected.map(m=>m.name).join(', '));
    series.replaceChildren();
    for (const m of models) {
      m.chip.setAttribute('aria-pressed',m.selected);
      m.chip.disabled = !m.selected && selected.length >= 4;
      m.row.classList.toggle('active',m.selected);
      if (!m.selected) continue;
      const g = draw('g',{stroke:m.tone,fill:'none'},series);
      const points = spokes.map(({id},i) => m.cells[id] && point(i,m.cells[id].score));
      // Only connect neighbouring observations, including across the top spoke.
      const path = points.map((p,i) => {
        const next = points[(i+1)%points.length];
        return p && next ? 'M'+p+'L'+next : '';
      }).join('');
      if (points.every(Boolean)) {
        draw('polygon',{points:points.join(' '),fill:m.tone,'fill-opacity':.12,stroke:'none'},g);
      }
      draw('path',{d:path,'stroke-dasharray':m.name==='People'?'7 6':'none'},g);
      points.forEach((p,i) => {
        if (!p) return;
        const dot = draw('circle',{cx:p[0],cy:p[1],r:m.name==='People'?4:5,fill:m.name==='People'?m.tone:'var(--ground)'},g);
        draw('title',{},dot).textContent = m.name+' · '+spokes[i].name+' · '+m.cells[spokes[i].id].display;
      });
    }
  }
  for (const m of [...models].sort((a,b)=>b.selected-a.selected)) {
    const chip = add($('#chips'),'button');
    m.chip = chip;
    chip.style.setProperty('--tone',m.tone);
    const mark = add(chip,'i');
    if (m.name === 'People') mark.style.borderTopStyle = 'dashed';
    add(chip,'span',m.name);
    add(chip,'small',m.count+' of '+axes.length+' experiments');
    chip.onclick = () => { m.selected = !m.selected; update(); };
  }
  update();
  $('.overview').hidden = false;
  const definitions = $('#definitions');
  for (const a of axes) {
    const p = add(definitions,'p');
    add(p,'strong',a.name+'. ');
    p.append(a.definition);
    if (a.id === 'senses') {
      const lifts = models.filter(m => m.cells.senses)
        .map(m => m.name+' ('+m.cells.senses.lift+')');
      p.append(' Measured lifts by model and reference group include '+new Intl.ListFormat('en').format(lifts)+'.');
    }
  }
  add(definitions,'p',selection);
  definitions.parentElement.hidden = false;

  const picker = $('#model');
  for (const m of models.filter(m=>!m.reference)) picker.add(new Option(m.name,m.name));
  function cards() {
    const model = models.find(m=>m.name===picker.value);
    for (const {id,method} of axes) {
      const card = $('#'+id);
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
