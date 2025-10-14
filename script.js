const year = document.querySelector("#currentyear");
const lastModified = document.querySelector("#lastModified");
const date = new Date();
year.textContent = date.getFullYear();
lastModified.textContent = `Last Modified: ${document.lastModified}`;
const $ = sel => document.querySelector(sel);
const qs = sel => document.querySelectorAll(sel);

function saveToLocal(key, value){
  localStorage.setItem(key, JSON.stringify(value));
}
function loadFromLocal(key, fallback=null){
  const v = localStorage.getItem(key);
  return v ? JSON.parse(v) : fallback;
}

/* Weather Module */
const LS_KEYS = {
  lastCity: 'dh_last_city',
  lastCurrency: 'dh_last_currency_pair',
  savedProfiles: 'dh_saved_profiles',
  lastDecision: 'dh_last_decision',
  lastWeather: 'dh_last_weather'
};


if(!loadFromLocal(LS_KEYS.savedProfiles)) saveToLocal(LS_KEYS.savedProfiles, []);


const weatherForm = $('#weather-form');
const cityInput = $('#city-input');
const weatherOutput = $('#weather-output');

async function geocodeCity(name){
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1`;
  const res = await fetch(url);
  if(!res.ok) throw new Error('Geocoding failed');
  const data = await res.json();
  if(!data.results || data.results.length === 0) throw new Error('City not found');
  return data.results[0]; 
}

async function fetchWeatherForCity(name){
  try{
    weatherOutput.innerHTML = '<p class="muted">Loading weather…</p>';
    const geo = await geocodeCity(name);
    const lat = geo.latitude;
    const lon = geo.longitude;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&daily=weathercode,temperature_2m_max,temperature_2m_min&timezone=auto`;
    const res = await fetch(url);
    const data = await res.json();
  
    saveToLocal(LS_KEYS.lastCity, name);
    saveToLocal(LS_KEYS.lastWeather, {city: geo.name, country: geo.country, data});
    renderWeather(geo, data);
  }catch(err){
    weatherOutput.innerHTML = `<p class="muted">Error: ${err.message}</p>`;
  }
}

function renderWeather(geo, data){
  const curr = data.current_weather;
  const daily = data.daily;
  const html = document.createElement('div');
  html.innerHTML = `
    <div class="center">
      <h3>${geo.name}, ${geo.country}</h3>
      <p><strong>${curr.temperature}°C</strong> — wind ${curr.windspeed} km/h</p>
    </div>
    <div class="center muted">
      <small>3-day forecast</small>
      <div style="display:flex;gap:12px;justify-content:center;margin-top:8px">
        ${daily.time.slice(0,3).map((t,i)=>`
          <div style="min-width:70px;background:#fbfbff;padding:8px;border-radius:8px;border:1px solid #eee">
            <div style="font-weight:600">${t}</div>
            <div style="font-size:0.9rem">${daily.temperature_2m_max[i]}° / ${daily.temperature_2m_min[i]}°</div>
          </div>`).join('')}
      </div>
    </div>
  `;
  weatherOutput.innerHTML = '';
  weatherOutput.appendChild(html);
}


weatherForm.addEventListener('submit', e => {
  e.preventDefault();
  const city = cityInput.value.trim();
  if(!city) return;
  fetchWeatherForCity(city);
});


const lastCity = loadFromLocal(LS_KEYS.lastCity);
if(lastCity) {
  cityInput.value = lastCity;

  setTimeout(()=> fetchWeatherForCity(lastCity), 700);
}

/* Currency Module (Frankfurter) */
const fromInput = $('#from-currency');
const toInput = $('#to-currency');
const amountInput = $('#amount');
const convertBtn = $('#convert-btn');
const currencyOutput = $('#currency-output');

async function convertCurrency(from, to, amount){
  currencyOutput.innerHTML = '<p class="muted">Converting…</p>';
  try{
    const url = `https://api.frankfurter.app/latest?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    const res = await fetch(url);
    if(!res.ok) throw new Error('Currency API error');
    const data = await res.json(); 
    const rate = data.rates[to] || Object.values(data.rates)[0];
    const result = (amount * rate).toFixed(2);
    saveToLocal(LS_KEYS.lastCurrency, {from,to,amount});
    currencyOutput.innerHTML = `<p><strong>${amount} ${from} = ${result} ${to}</strong></p><p class="muted">Rate: 1 ${from} = ${rate} ${to} (date: ${data.date})</p>`;
  }catch(err){
    currencyOutput.innerHTML = `<p class="muted">Error: ${err.message}</p>`;
  }
}

convertBtn.addEventListener('click', e => {
  e.preventDefault();
  const from = fromInput.value.trim().toUpperCase() || 'USD';
  const to = toInput.value.trim().toUpperCase() || 'EUR';
  const amount = parseFloat(amountInput.value) || 0;
  convertCurrency(from,to,amount);
});


const lastCurrency = loadFromLocal(LS_KEYS.lastCurrency);
if(lastCurrency){
  fromInput.value = lastCurrency.from;
  toInput.value = lastCurrency.to;
  amountInput.value = lastCurrency.amount;
}

/*  Random User Module */
const genUserBtn = $('#gen-user');
const profileOutput = $('#profile-output');
const saveProfileBtn = $('#save-profile');
const savedProfilesContainer = $('#saved-profiles');
const savedCount = $('#saved-count');
const clearProfilesBtn = $('#clear-profiles');

let currentProfile = null;

function mapRandomUserToProfile(raw){
  
  const p = {
    uuid: raw.login.uuid,
    username: raw.login.username,
    first: raw.name.first,
    last: raw.name.last,
    email: raw.email,
    phone: raw.phone,
    cell: raw.cell,
    street: `${raw.location.street.number} ${raw.location.street.name}`,
    city: raw.location.city,
    state: raw.location.state,
    country: raw.location.country,
    postcode: raw.location.postcode,
    dob: raw.dob.date,
    age: raw.dob.age,
    nat: raw.nat,
    picture_large: raw.picture.large,
    picture_thumb: raw.picture.thumbnail
  };
  return p;
}

async function generateRandomUser(){
  profileOutput.innerHTML = '<p class="muted">Generating user…</p>';
  try{
    const res = await fetch('https://randomuser.me/api/?nat=us,gb,fr,de&inc=name,location,email,login,dob,phone,cell,picture,nat');
    const data = await res.json();
    const raw = data.results[0];
    currentProfile = mapRandomUserToProfile(raw);
    renderProfile(currentProfile);
    saveProfileBtn.classList.remove('hidden');
  }catch(err){
    profileOutput.innerHTML = `<p class="muted">Error: ${err.message}</p>`;
  }
}

function renderProfile(p){
  profileOutput.innerHTML = `
    <div class="flip-card">
      <div class="flip-card-inner" id="profile-inner">
        <div class="flip-front center">
          <img src="${p.picture_large}" alt="avatar" style="width:120px;height:120px;border-radius:12px;object-fit:cover">
          <h3>${p.first} ${p.last}</h3>
          <p class="muted">${p.email}</p>
        </div>
        <div class="flip-back center">
          <p><strong>Location</strong></p>
          <p>${p.street}, ${p.city}, ${p.state}, ${p.country} (${p.postcode})</p>
          <p><strong>Phone</strong> ${p.phone}</p>
          <p><strong>Age</strong> ${p.age}</p>
        </div>
      </div>
    </div>
  `;
  
  const inner = $('#profile-inner');
  if(inner){
    inner.parentElement.addEventListener('click', ()=>{
      inner.parentElement.classList.toggle('is-flipped');
    });
  }
}

genUserBtn.addEventListener('click', e => {
  e.preventDefault();
  generateRandomUser();
});

saveProfileBtn.addEventListener('click', e => {
  e.preventDefault();
  if(!currentProfile) return;
  const saved = loadFromLocal(LS_KEYS.savedProfiles, []);
  saved.push(currentProfile);
  saveToLocal(LS_KEYS.savedProfiles, saved);
  updateSavedList();
  savedProfileFlash();
});

function savedProfileFlash(){
  saveProfileBtn.classList.add('pulse');
  setTimeout(()=> saveProfileBtn.classList.remove('pulse'), 1500);
}

function updateSavedList(){
  const saved = loadFromLocal(LS_KEYS.savedProfiles, []);
  savedProfilesContainer.innerHTML = '';
  saved.forEach((p, idx) => {
    const div = document.createElement('div');
    div.className = 'profile-card-mini';
    div.innerHTML = `<img src="${p.picture_thumb}" alt="${p.first}"><div><div><strong>${p.first} ${p.last}</strong> <small class="muted">(${p.nat})</small></div><div class="muted">${p.email}</div></div>`;
    div.addEventListener('click', ()=>{
    
      renderProfile(p);
    });
    savedProfilesContainer.appendChild(div);
  });
  savedCount.textContent = saved.length;
}


clearProfilesBtn.addEventListener('click', ()=>{
  if(confirm('Clear all saved profiles?')){
    saveToLocal(LS_KEYS.savedProfiles, []);
    updateSavedList();
  }
});


updateSavedList();

/*  YesNo Decision Module  */
const askBtn = $('#ask-btn');
const questionInput = $('#decision-question');
const decisionOutput = $('#decision-output');

async function askYesNo(question){
  decisionOutput.innerHTML = '<p class="muted">Asking…</p>';
  try{
    const res = await fetch('https://yesno.wtf/api');
    const data = await res.json(); 
    saveToLocal(LS_KEYS.lastDecision, {question, answer:data.answer, image:data.image});
    renderDecision(data, question);
  }catch(err){
    decisionOutput.innerHTML = `<p class="muted">Error: ${err.message}</p>`;
  }
}

function renderDecision(data, question){
  decisionOutput.innerHTML = `
    <div class="center">
      <p><strong>Q:</strong> ${question || '<em>(no question)</em>'}</p>
      <p style="font-size:1.2rem"><strong>Answer: ${data.answer.toUpperCase()}</strong></p>
      <img class="decision-gif" src="${data.image}" alt="gif">
    </div>
  `;
}

askBtn.addEventListener('click', (e)=>{
  e.preventDefault();
  askYesNo(questionInput.value.trim());
});


