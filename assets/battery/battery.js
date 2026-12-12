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
    m.selected = Boolean(m.selected);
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
      : [[0,-181],[130,-153],[209,-61],[209,67],[130,159],[0,186],[-130,159],[-213,65],[-209,-61],[-130,-153]];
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
      chip.title = m.alignmentOnly && !m.name.startsWith('GPT-3') ? m.name+' · sensory tasks' : m.reference ? m.name+' · from the papers' : m.name+' · '+m.count+' of 9 experiments';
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
  fetch('/assets/battery/alignment_data.json?t='+Date.now()).then(r=>r.json()).then(data=>{
    const {agents,peers,people,variance,ceiling} = data;
    const colors = {GPT:'light-dark(#00776c,#61d5c1)',Gemini:'light-dark(#4255bf,#a8b6ff)',
      Claude:'light-dark(#b64b1b,#ffac80)',Other:'light-dark(#804789,#dfa7f2)',People:'var(--ink)'};
    const short = a => a.name.replace(/^Gemini (\S+) Flash$/,'Flash $1')
      .replace(/^Gemini (\S+) Pro Preview$/,'Pro $1').replace(/^Gemini 4 |^Claude |^GPT[ -]6\.\d /,'');
    const fmt = n => n.toFixed(2);
    $('#map-finding').textContent = 'Across six senses, models agreed '+(peers>people?'more':'less')+
      ' with each other (ρ = '+fmt(peers)+') than with people (ρ = '+fmt(people)+').';
    const bars = $('#bars');
    bars.style.setProperty('--ceiling',ceiling*100+'%');
    for (const a of agents.slice(1).sort((a,b)=>b.agreement-a.agreement)) {
      const name = add(bars,'b',a.name+(a.paper?' *':''));
      const track = add(bars,'div');
      track.className='track';
      track.style.color=colors[a.family];
      add(track,'i').style.width=a.agreement*100+'%';
      const ci=add(track,'span');
      ci.className='ci';
      ci.style.left=a.ci[0]*100+'%';
      ci.style.width=(a.ci[1]-a.ci[0])*100+'%';
      const value=add(bars,'span',a.agreement.toFixed(3));
      value.title=track.title=name.title='95% CI '+a.ci.map(fmt).join('–');
    }
    const ticks=add(bars,'div');
    ticks.className='ticks';
    for(const t of ['0','0.25','0.50','0.75','1']) add(ticks,'span',t);
    $('#ceiling').textContent='Human ceiling '+fmt(ceiling)+' (pitch and consonants only). ';
    add($('#ceiling'),'span','* Paper models.').style.whiteSpace='nowrap';
    for(const family of new Set(agents.map(a=>a.family))) {
      add($('#families'),'span',(family==='People'?'★ ':'● ')+family).style.color=colors[family];
    }
    const caption=$('#map-caption');
    const note='Closer points indicate more similar rankings. The map captures '+(100*variance).toFixed(1)+'% of the positive variance. Distances are approximate.';
    caption.textContent=note;
    const svg=$('#scatter');
    function draw(parent,tag,attrs,text) {
      const el=document.createElementNS(svg.namespaceURI,tag);
      for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
      if(text) el.textContent=text;
      parent.append(el);
      return el;
    }
    // Rotate both axes together to leave more room for the labels on the left.
    const angle=Math.PI/15;
    const points=agents.map(a=>{
      const model=models.find(m=>m.name===a.model);
      const info=a.name+' · '+a.family+' · ρ with people '+a.agreement.toFixed(3);
      const g=draw(svg,'g',{role:'button',tabindex:0,'aria-label':info,fill:'currentColor'});
      g.style.color=colors[a.family];
      const line=draw(g,'line',{stroke:'currentColor',opacity:.55,'stroke-width':1});
      const marker=draw(g,'g',{});
      draw(marker,'circle',{r:11,fill:'transparent'});
      draw(marker,'circle',{r:a.family==='People'?14:8,class:'ring'});
      if(a.family==='People') draw(marker,'path',{d:'M0 -12 3 -4 12 -4 5 2 7 11 0 6 -7 11 -5 2 -12 -4 -3 -4Z'});
      else draw(marker,'circle',{r:5});
      const label=draw(g,'text',{'dominant-baseline':'central'},short(a));
      const show=()=>caption.textContent=info+(model.chip.disabled?' · Deselect a model first (four selected).':'');
      g.onfocus=g.onmouseenter=show;
      g.onblur=g.onmouseleave=()=>caption.textContent=note;
      g.onclick=()=>{model.chip.click();show();};
      g.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)g.onclick();}
      };
      return {a,g,marker,label,line,model,
        u:a.x*Math.cos(angle)+a.y*Math.sin(angle),
        v:a.y*Math.cos(angle)-a.x*Math.sin(angle)};
    });
    function sync() {
      for(const {model,g} of points) {
        g.setAttribute('aria-pressed',!!model.selected);
        g.setAttribute('aria-disabled',model.chip.disabled);
      }
    }
    charts.push(sync);
    sync();
    const scaleBar=draw(svg,'g',{fill:'var(--ink-2)'});
    const scaleLine=draw(scaleBar,'path',{stroke:'currentColor','stroke-width':1.5,fill:'none'});
    draw(scaleBar,'text',{x:0,y:19},'0.10 distance');
    $('#map-charts').hidden=false;
    $('#map-table').hidden=true;

    function layout() {
      const width=svg.clientWidth;
      const height=Math.min(420,Math.max(335,width*.76));
      svg.setAttribute('height',height);
      const xs=points.map(p=>p.u),ys=points.map(p=>p.v);
      const dx=Math.max(...xs)-Math.min(...xs),dy=Math.max(...ys)-Math.min(...ys);
      const scale=Math.min((width-44)/dx,(height-56)/dy);
      scaleBar.setAttribute('transform','translate('+(width-99)+' '+(height-28)+')');
      scaleLine.setAttribute('d','M0 -4v8M0 0h'+scale*.1+'v-4v8');
      for(const p of points) {
        p.x=(width-scale*dx)/2+(p.u-Math.min(...xs))*scale;
        p.y=(height-scale*dy)/2+(Math.max(...ys)-p.v)*scale;
      }
      // Separate coincident hit targets just enough to distinguish their rings.
      for(let n=0;n<20;n++) for(const [i,p] of points.entries()) for(const q of points.slice(i+1)) {
        const x=q.x-p.x,y=q.y-p.y,d=Math.hypot(x,y);
        if(d>=16) continue;
        const shift=(16-d)/2;
        const sx=d?shift*x/d:shift,sy=d?shift*y/d:0;
        p.x-=sx;p.y-=sy;q.x+=sx;q.y+=sy;
      }
      const boxes=points.map(p=>[p.x-10,p.y-10,p.x+10,p.y+10]);
      boxes.push([width-104,height-39,width,height]);
      // Fan dense clusters into two ordered columns. Isolated points get first
      // choice of space beside their markers.
      const isolated=[],cluster=[];
      for(const p of points) {
        const close=points.some(q=>q!==p && Math.hypot(q.a.x-p.a.x,q.a.y-p.a.y)<.08);
        (close?cluster:isolated).push(p);
      }
      const split=[...cluster].sort((a,b)=>a.u-b.u)[Math.floor(cluster.length/2)]?.u;
      function place(p,side=0,target=p.y) {
        const {x,y,label,marker,line}=p;
        const w=Math.ceil(label.getComputedTextLength()*1.05)+4;
        marker.setAttribute('transform','translate('+x+' '+y+')');
        let left,cy;
        search: for(let offset=0;offset<height;offset+=3) {
          for(const h of [target-offset,target+offset]) for(const dir of side?[side]:[1,-1]) {
            if(h<11||h>height-11) continue;
            const gap=side===1?30:p.a.family==='People'?19:15;
            for(let k=gap;k<=gap+(side?40:0);k+=4) {
              const l=x+(dir===1?k:-k-w);
              if(l<1||l+w>width-1) break;
              if(boxes.some(([a,b,c,d])=>l<c && l+w>a && h-11<d && h+11>b)) continue;
              left=l;cy=h;break search;
            }
          }
        }
        if(left===undefined && side) return place(p);
        if(left===undefined){left=0;cy=height-12;}
        boxes.push([left,cy-11,left+w,cy+11]);
        label.setAttribute('x',left+2);
        label.setAttribute('y',cy);
        const end=left>x?left-2:left+w+2;
        const length=Math.hypot(end-x,cy-y);
        line.style.display=length<13?'none':'';
        line.setAttribute('x1',x+(end-x)*10/length);
        line.setAttribute('y1',y+(cy-y)*10/length);
        line.setAttribute('x2',end);
        line.setAttribute('y2',cy);
      }
      for(const p of isolated) place(p,0,p.x>width-50?p.y+30:p.y);
      for(const side of [-1,1]) {
        const bank=cluster.filter(p=>(p.u<split?-1:1)===side).sort((a,b)=>a.y-b.y);
        if(!bank.length) continue;
        const center=bank.reduce((sum,p)=>sum+p.y,0)/bank.length;
        bank.forEach((p,i)=>place(p,side,center-(side<0?12:0)+25*(i-(bank.length-1)/2)));
      }
    }
    new ResizeObserver(layout).observe(svg);
    document.fonts.ready.then(()=>{
      layout();
      if(location.hash==='#map') document.querySelector('#map').scrollIntoView();
    });
  }).catch(console.error);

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
      const lifts = models.filter(m => m.cells.pitch?.lift)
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
      if (!card) continue;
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
