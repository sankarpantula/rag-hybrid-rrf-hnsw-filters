window.askQuestion = async function askQuestion() {
  const qEl = document.getElementById('question');
  const chatBox = document.getElementById('chat-box');
  const question = (qEl?.value || '').trim();
  if (!question) return;

  // Show user's message
  const userBubble = document.createElement('div');
  userBubble.className = 'text-right';
  userBubble.innerHTML = `<span class="inline-block bg-blue-600 text-white px-3 py-2 rounded-lg mb-1">${escapeHtml(question)}</span>`;
  chatBox.appendChild(userBubble);

  // Typing indicator
  const typing = document.createElement('div');
  typing.className = 'text-gray-500 text-sm';
  typing.textContent = 'Assistant is typing…';
  chatBox.appendChild(typing);
  chatBox.scrollTop = chatBox.scrollHeight;

  // Build filters payload if fields exist (safe no-ops if not present)
  const val = (id) => document.getElementById(id)?.value || undefined;
  const splitCsv = (id) =>
    (val(id) || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const payload = {
    question,
    filters: {
      filenameLike: val('filter_filename'),
      labelsAny: splitCsv('filter_label'),
      mimetypes: splitCsv('filter_mimetype'),
      category: val('filter_cat'),
      source: val('filter_src'),
      publishedFrom: val('filter_from'),
      publishedTo: val('filter_to')
    }
  };

  try {
    const resp = await fetch('/chat/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }

    const data = await resp.json();

    // Remove typing indicator
    typing.remove();

    // Assistant bubble
    const answer = (data && data.answer) || 'No answer.';
    const botBubble = document.createElement('div');
    botBubble.className = 'text-left';
    botBubble.innerHTML = `<span class="inline-block bg-gray-200 text-gray-900 px-3 py-2 rounded-lg mb-1">${escapeHtml(answer)}</span>`;
    chatBox.appendChild(botBubble);
    chatBox.scrollTop = chatBox.scrollHeight;
  } catch (err) {
    typing.remove();
    const errBubble = document.createElement('div');
    errBubble.className = 'text-left text-red-600';
    errBubble.textContent = `Error: ${err?.message || err}`;
    chatBox.appendChild(errBubble);
  }
};

// Simple HTML escaper
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}

// Rich table interactions (same as before)
(function(){
  const tbody=document.getElementById('docsTbody');
  if(!tbody) return;

  const search=document.getElementById('docSearch');
  const pageSizeEl=document.getElementById('pageSize');
  const prev=document.getElementById('prevPage');
  const next=document.getElementById('nextPage');
  const pageInfo=document.getElementById('pageInfo');
  const totalInfo=document.getElementById('totalInfo');

  const initRows=[...tbody.querySelectorAll('tr')].map(tr=>{
    const tds=tr.querySelectorAll('td');
    return {
      tr,
      filename: tds[0]?.innerText.trim()||'',
      mimetype: tds[1]?.innerText.trim()||'',
      size_bytes: parseInt(tds[2]?.getAttribute('data-value')||'0'),
      status: tds[3]?.innerText.trim()||''
    };
  });

  let state={q:'',page:1,pageSize:25,sort:{col:'filename',dir:'asc'}};

  function render(){
    const q=state.q.toLowerCase();
    let filtered=q?initRows.filter(r=>r.filename.toLowerCase().includes(q)||r.mimetype.toLowerCase().includes(q)||r.status.toLowerCase().includes(q)):initRows.slice();
    filtered.sort((a,b)=>{
      let av=a[state.sort.col]; let bv=b[state.sort.col];
      if(typeof av==='number'&&typeof bv==='number') return state.sort.dir==='asc'?av-bv:bv-av;
      return state.sort.dir==='asc'?String(av).localeCompare(String(bv)):String(bv).localeCompare(String(av));
    });
    const total=filtered.length;
    const pages=Math.max(1,Math.ceil(total/state.pageSize));
    state.page=Math.min(state.page,pages);

    const start=(state.page-1)*state.pageSize;
    const end=start+state.pageSize;
    const visible=filtered.slice(start,end);

    tbody.innerHTML=''; visible.forEach(r=>tbody.appendChild(r.tr));
    pageInfo.textContent=`Page ${state.page} of ${pages}`;
    totalInfo.textContent=`${total} total`;
    prev.disabled=state.page<=1;
    next.disabled=state.page>=pages;
  }

  search?.addEventListener('input',e=>{state.q=e.target.value; state.page=1; render();});
  pageSizeEl?.addEventListener('change',e=>{state.pageSize=parseInt(e.target.value)||25; state.page=1; render();});
  prev?.addEventListener('click',()=>{if(state.page>1){state.page--; render();}});
  next?.addEventListener('click',()=>{state.page++; render();});

  document.querySelectorAll('#docsTable thead th[data-col]').forEach(th=>{
    th.addEventListener('click',()=>{
      const col=th.getAttribute('data-col');
      const same=state.sort.col===col;
      state.sort={col,dir:same&&(state.sort.dir==='asc')?'desc':'asc'};
      render();
    })
  });

  render();
})();