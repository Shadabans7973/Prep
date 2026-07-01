// ============ Storage helpers ============
const STORE_KEY = 'gateConsole.v1';

function loadData(){
  try{
    const raw = localStorage.getItem(STORE_KEY);
    if(!raw) return defaultData();
    const parsed = JSON.parse(raw);
    return { ...defaultData(), ...parsed };
  }catch(e){
    console.error('Failed to load data, resetting.', e);
    return defaultData();
  }
}

function defaultData(){
  return {
    examDate: '',
    targetScore: '',
    targetRank: '',
    goalQuote: '',
    dailyTasks: [],      // {id, text, done}
    monthlyTasks: [],    // {id, text, done}
    week: {},            // { 'YYYY-MM-DD(monday)': { mon:'', tue:'', wed:'', thu:'', fri:'', checks:{mon:false,...} } }
    hoursTotal: 0,
    questionsTotal: 0
  };
}

function saveData(){
  localStorage.setItem(STORE_KEY, JSON.stringify(data));
}

let data = loadData();

// ============ Utility ============
function uid(){
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function getMondayKey(d = new Date()){
  const date = new Date(d);
  const day = date.getDay(); // 0 Sun .. 6 Sat
  const diff = (day === 0 ? -6 : 1 - day); // shift to Monday
  date.setDate(date.getDate() + diff);
  date.setHours(0,0,0,0);
  return date.toISOString().slice(0,10);
}

function formatDateNice(d){
  return d.toLocaleDateString('en-IN', { weekday:'short', day:'2-digit', month:'short', year:'numeric' });
}

// ============ Clock / date ============
function renderClock(){
  document.getElementById('clockDate').textContent = formatDateNice(new Date());
}

// ============ Remaining days / target card ============
function renderTarget(){
  document.getElementById('examDate').value = data.examDate || '';
  document.getElementById('targetScore').value = data.targetScore || '';
  document.getElementById('targetRank').value = data.targetRank || '';
  document.getElementById('goalQuote').value = data.goalQuote || '';

  const daysNumEl = document.getElementById('daysNum');
  if(data.examDate){
    const today = new Date(); today.setHours(0,0,0,0);
    const exam = new Date(data.examDate); exam.setHours(0,0,0,0);
    const diff = Math.ceil((exam - today) / 86400000);
    daysNumEl.textContent = diff >= 0 ? diff : '0';
  } else {
    daysNumEl.textContent = '—';
  }
}

document.getElementById('examDate').addEventListener('change', e=>{
  data.examDate = e.target.value; saveData(); renderTarget();
});
document.getElementById('targetScore').addEventListener('input', e=>{
  data.targetScore = e.target.value; saveData();
});
document.getElementById('targetRank').addEventListener('input', e=>{
  data.targetRank = e.target.value; saveData();
});
document.getElementById('goalQuote').addEventListener('input', e=>{
  data.goalQuote = e.target.value; saveData();
});

// ============ Generic task list (daily + monthly) ============
function renderTaskList(listKey, listEl, emptyText){
  const tasks = data[listKey];
  listEl.innerHTML = '';
  if(tasks.length === 0){
    const hint = document.createElement('li');
    hint.className = 'empty-hint';
    hint.textContent = emptyText;
    listEl.appendChild(hint);
    return;
  }
  tasks.forEach(task=>{
    const li = document.createElement('li');
    li.className = 'task-item' + (task.done ? ' done' : '');

    const check = document.createElement('button');
    check.className = 'task-check' + (task.done ? ' checked' : '');
    check.setAttribute('aria-label', task.done ? 'Mark as not done' : 'Mark as done');
    check.addEventListener('click', ()=>{
      task.done = !task.done;
      saveData();
      renderTaskList(listKey, listEl, emptyText);
      if(listKey === 'dailyTasks') renderDailyProgress();
    });

    const text = document.createElement('span');
    text.className = 'task-text';
    text.textContent = task.text;
    text.addEventListener('click', ()=> check.click());

    const del = document.createElement('button');
    del.className = 'task-del';
    del.setAttribute('aria-label', 'Delete task');
    del.textContent = '✕';
    del.addEventListener('click', ()=>{
      data[listKey] = data[listKey].filter(t => t.id !== task.id);
      saveData();
      renderTaskList(listKey, listEl, emptyText);
      if(listKey === 'dailyTasks') renderDailyProgress();
    });

    li.appendChild(check);
    li.appendChild(text);
    li.appendChild(del);
    listEl.appendChild(li);
  });
}

function renderDailyProgress(){
  const total = data.dailyTasks.length;
  const done = data.dailyTasks.filter(t=>t.done).length;
  document.getElementById('dailyProgress').textContent = `${done} / ${total} done`;
}

// --- Daily form ---
const dailyListEl = document.getElementById('dailyList');
document.getElementById('dailyForm').addEventListener('submit', e=>{
  e.preventDefault();
  const input = document.getElementById('dailyInput');
  const text = input.value.trim();
  if(!text) return;
  data.dailyTasks.push({ id: uid(), text, done: false });
  input.value = '';
  saveData();
  renderTaskList('dailyTasks', dailyListEl, 'No tasks yet — add today\u2019s first task above.');
  renderDailyProgress();
});

document.getElementById('clearDaily').addEventListener('click', ()=>{
  data.dailyTasks = data.dailyTasks.filter(t => !t.done);
  saveData();
  renderTaskList('dailyTasks', dailyListEl, 'No tasks yet — add today\u2019s first task above.');
  renderDailyProgress();
});

// --- Monthly form ---
const monthlyListEl = document.getElementById('monthlyList');
document.getElementById('monthlyForm').addEventListener('submit', e=>{
  e.preventDefault();
  const input = document.getElementById('monthlyInput');
  const text = input.value.trim();
  if(!text) return;
  data.monthlyTasks.push({ id: uid(), text, done: false });
  input.value = '';
  saveData();
  renderTaskList('monthlyTasks', monthlyListEl, 'No monthly goals yet.');
});

// ============ Weekly Mon-Fri ============
const WEEK_DAYS = [
  { key:'mon', label:'MON' },
  { key:'tue', label:'TUE' },
  { key:'wed', label:'WED' },
  { key:'thu', label:'THU' },
  { key:'fri', label:'FRI' },
];

function getCurrentWeek(){
  const mondayKey = getMondayKey();
  if(!data.week[mondayKey]){
    data.week[mondayKey] = {
      text: { mon:'', tue:'', wed:'', thu:'', fri:'' },
      checks: { mon:false, tue:false, wed:false, thu:false, fri:false }
    };
    saveData();
  }
  return { mondayKey, week: data.week[mondayKey] };
}

function renderWeek(){
  const { week } = getCurrentWeek();
  const grid = document.getElementById('weekGrid');
  grid.innerHTML = '';

  WEEK_DAYS.forEach(d=>{
    const row = document.createElement('div');
    row.className = 'week-day';

    const label = document.createElement('span');
    label.className = 'week-day-label';
    label.textContent = d.label;

    const input = document.createElement('input');
    input.className = 'week-day-input';
    input.type = 'text';
    input.placeholder = 'plan for ' + d.label.toLowerCase();
    input.value = week.text[d.key] || '';
    input.addEventListener('input', e=>{
      week.text[d.key] = e.target.value;
      saveData();
    });

    const check = document.createElement('button');
    check.className = 'week-day-check' + (week.checks[d.key] ? ' checked' : '');
    check.setAttribute('aria-label', 'Toggle ' + d.label + ' done');
    check.addEventListener('click', ()=>{
      week.checks[d.key] = !week.checks[d.key];
      saveData();
      renderWeek();
    });

    row.appendChild(label);
    row.appendChild(input);
    row.appendChild(check);
    grid.appendChild(row);
  });
}

// ============ Stats: hours + questions ============
function renderStats(){
  document.getElementById('hoursTotal').innerHTML =
    `${Number(data.hoursTotal).toFixed(1)}<span class="stat-unit">hrs</span>`;
  document.getElementById('questionsTotal').innerHTML =
    `${Number(data.questionsTotal)}<span class="stat-unit">qs</span>`;
}

document.getElementById('hoursForm').addEventListener('submit', e=>{
  e.preventDefault();
  const input = document.getElementById('hoursInput');
  const val = parseFloat(input.value);
  if(!val || val <= 0) return;
  data.hoursTotal = Number((data.hoursTotal + val).toFixed(2));
  input.value = '';
  saveData();
  renderStats();
});

document.getElementById('questionsForm').addEventListener('submit', e=>{
  e.preventDefault();
  const input = document.getElementById('questionsInput');
  const val = parseInt(input.value, 10);
  if(!val || val <= 0) return;
  data.questionsTotal = data.questionsTotal + val;
  input.value = '';
  saveData();
  renderStats();
});

// ============ Reset ============
document.getElementById('resetAll').addEventListener('click', ()=>{
  if(confirm('This will permanently delete all tracked data on this device. Continue?')){
    localStorage.removeItem(STORE_KEY);
    data = defaultData();
    renderAll();
  }
});

// ============ Init ============
function renderAll(){
  renderClock();
  renderTarget();
  renderTaskList('dailyTasks', dailyListEl, 'No tasks yet — add today\u2019s first task above.');
  renderDailyProgress();
  renderTaskList('monthlyTasks', monthlyListEl, 'No monthly goals yet.');
  renderWeek();
  renderStats();
}

renderAll();