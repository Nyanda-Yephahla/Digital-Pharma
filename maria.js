/* =====================================================================
   maria.js  -  Chat with Maria (AI pharmacist)
   Used by Home.html and COLLECTION.html.
   Simple version: Maria looks for keywords in the customer's message
   and replies with general OTC (schedule 0-2) advice.
   On the collection page she can also add products to the order
   (COLLECTION.js sets window.mariaCollection).
   ===================================================================== */
var mariaChat = document.getElementById('mariaChat');
var mariaOpenBtn = document.getElementById('mariaOpenBtn');
var mariaCloseBtn = document.getElementById('mariaCloseBtn');
var chatMessages = document.getElementById('chatMessages');
var chatQuick = document.getElementById('chatQuick');
var chatForm = document.getElementById('chatForm');
var chatInput = document.getElementById('chatInput');
var mariaStarted = false;

// Serious symptoms: Maria sends the customer to a doctor
var warningWords = ['chest pain', 'cant breathe', "can't breathe", 'difficulty breathing',
  'blood in', 'bleeding', 'vomiting blood', 'coughing blood', 'faint', 'unconscious',
  'overdose', 'suicide', 'seizure', 'stroke', 'swollen face'];

// Questions about how collection works (these are checked first)
var infoTopics = [
  { words: ['repeat', 'chronic', 'script', 'prescription', 'blood pressure', 'diabetes', 'sugar'],
    advice: 'Repeat (chronic) medicine needs a valid script. Choose your medicine under "Repeat medicine", tick the script confirmation, and finalise your order.\nThe pharmacist will check your script before handing the medicine over.' },
  { words: ['collect', 'pick up', 'pickup', 'slot', 'appointment', 'collection'],
    advice: 'When you press FINALISE ORDER you choose a date and a 10-minute collection slot. Each slot can only be booked by one customer, so please arrive on time.' },
  { words: ['pay', 'payment', 'cost', 'card', 'cash'],
    advice: 'You do not pay online. Payment is made in store at the collection counter, once you are happy with your order.' }
];

// Each topic has words to look for, the advice to give, and
// the product ids on the collection page that go with it
var topics = [
  { words: ['headache', 'migraine', 'head pain'],
    advice: 'For a mild headache you can take paracetamol. Drink water and rest in a quiet room.\nIf it is severe, sudden, or lasts more than 3 days, please see a doctor.',
    products: ['otc-paracetamol', 'otc-ibuprofen'] },
  { words: ['fever', 'temperature'],
    advice: 'Paracetamol can help bring down a fever. Drink plenty of fluids and rest.\nIf the fever lasts more than 3 days, or is above 39.5C, please see a doctor.',
    products: ['otc-paracetamol'] },
  { words: ['cough'],
    advice: 'For a dry cough, a cough lozenge or a dry-cough syrup can help.\nFor a chesty cough, an expectorant syrup helps loosen the mucus.\nSee a doctor if it lasts more than 2 weeks.',
    products: ['otc-drycough', 'otc-chesty', 'otc-lozenges'] },
  { words: ['sore throat', 'throat'],
    advice: 'Throat lozenges or a throat spray can ease the pain. Gargle with warm salty water and drink warm fluids.\nSee a doctor if it lasts more than a week or you struggle to swallow.',
    products: ['otc-lozenges'] },
  { words: ['flu', 'cold', 'blocked nose', 'runny nose', 'sneezing'],
    advice: 'A nasal saline spray helps a blocked nose, and paracetamol helps with aches. Rest and drink lots of fluids.\nAn antihistamine can help if your nose is runny.',
    products: ['otc-saline', 'otc-paracetamol', 'otc-cetirizine'] },
  { words: ['allergy', 'allergies', 'hayfever', 'hay fever', 'itchy eyes'],
    advice: 'A non-drowsy antihistamine tablet (like cetirizine or loratadine) usually helps. Saline nasal spray can also help.',
    products: ['otc-cetirizine', 'otc-saline'] },
  { words: ['stomach', 'nausea', 'vomit', 'indigestion', 'heartburn', 'acid'],
    advice: 'For heartburn or indigestion, an antacid can give quick relief. Avoid spicy and fatty foods.\nFor nausea, sip water slowly and rest.\nSee a doctor if the pain is strong or does not go away.',
    products: ['otc-antacid', 'otc-ors'] },
  { words: ['diarrhoea', 'diarrhea', 'runny tummy'],
    advice: 'The most important thing is to drink fluids. An oral rehydration sachet replaces lost salts.\nSee a doctor if it lasts more than 2 days, or if a child or elderly person is affected.',
    products: ['otc-ors'] },
  { words: ['constipation'],
    advice: 'Drink more water and eat more fibre. A mild laxative or fibre supplement can help.',
    products: ['otc-fibre'] },
  { words: ['back pain', 'muscle', 'sprain', 'joint', 'body ache', 'aches'],
    advice: 'Paracetamol or ibuprofen can ease pain (take ibuprofen with food). A pain-relief gel or a hot or cold pack can also help.\nIbuprofen is not suitable for everyone, so ask me if you have stomach ulcers, asthma or kidney problems.',
    products: ['otc-paracetamol', 'otc-ibuprofen', 'otc-gel'] },
  { words: ['period', 'cramps', 'menstrual'],
    advice: 'Ibuprofen or paracetamol can ease period cramps. A hot water bottle can also help.',
    products: ['otc-ibuprofen', 'otc-paracetamol'] },
  { words: ['rash', 'itch', 'sunburn', 'insect', 'bite', 'sting'],
    advice: 'A soothing cream such as calamine lotion or a hydrocortisone 1% cream can help with itching. An antihistamine tablet can also help.\nSee a doctor if the rash spreads quickly or you have a fever.',
    products: ['otc-calamine', 'otc-hydrocortisone', 'otc-cetirizine'] },
  { words: ['sleep', 'insomnia', 'cant sleep', "can't sleep"],
    advice: 'Try a regular bedtime and no screens an hour before bed. A herbal sleep aid (like valerian) may help.\nIf it carries on for weeks, please speak to a doctor.',
    products: ['otc-sleep'] },
  { words: ['vitamin', 'immune', 'tired', 'energy'],
    advice: 'A daily multivitamin can help to top up your nutrition. Have a look at our VITAMINS page.\nIf you feel tired all the time, please also see a doctor to check why.',
    products: ['otc-multivit'] }
];

function addMessage(text, who) {
  var bubble = document.createElement('div');
  bubble.className = 'msg ' + who;
  bubble.textContent = text;
  chatMessages.appendChild(bubble);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Shows "+ Product" buttons under Maria's advice (collection page only)
function addProductButtons(ids) {
  if (!window.mariaCollection || !ids) return;
  var row = document.createElement('div');
  row.className = 'msg-products';
  for (var i = 0; i < ids.length; i++) {
    var name = window.mariaCollection.getName(ids[i]);
    if (!name) continue;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '+ ' + name;
    btn.setAttribute('data-id', ids[i]);
    btn.addEventListener('click', function () {
      window.mariaCollection.add(this.getAttribute('data-id'));
      this.textContent = 'Added \u2713';
      this.disabled = true;
    });
    row.appendChild(btn);
  }
  chatMessages.appendChild(row);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Returns { text: '...', products: [...] }
function findReply(message) {
  var text = message.toLowerCase();
  var i, w;

  // 1. Check for serious symptoms first
  for (i = 0; i < warningWords.length; i++) {
    if (text.indexOf(warningWords[i]) !== -1) {
      return { text: 'This sounds serious. Please do not wait: go to your nearest doctor or emergency room, or call 10177 (ambulance) right away.' };
    }
  }

  // 2. Greetings
  if (text === 'hi' || text === 'hello' || text === 'hey') {
    return { text: 'Hello! Tell me what is bothering you and I will suggest something over the counter.' };
  }

  // 3. Questions about repeat medicine, collection and payment
  for (i = 0; i < infoTopics.length; i++) {
    for (w = 0; w < infoTopics[i].words.length; w++) {
      if (text.indexOf(infoTopics[i].words[w]) !== -1) {
        return { text: infoTopics[i].advice };
      }
    }
  }

  // 4. Look for a matching symptom topic
  for (i = 0; i < topics.length; i++) {
    for (w = 0; w < topics[i].words.length; w++) {
      if (text.indexOf(topics[i].words[w]) !== -1) {
        var ending;
        if (window.mariaCollection) {
          ending = '\n\nPlease read the label, and tell me if you are pregnant, allergic to any medicine, or taking other medication. Tap a button below to add it to your collection order.';
        } else {
          ending = '\n\nPlease read the label, and tell me if you are pregnant, allergic to any medicine, or taking other medication. You can order from our OTC page.';
        }
        return { text: topics[i].advice + ending, products: topics[i].products };
      }
    }
  }

  // 5. Nothing matched
  return { text: 'I am not sure I understood. Could you tell me your main symptom, like headache, cough, sore throat or stomach ache? If it is a prescription medicine, please use our DISPENSARY page.' };
}

function sendMessage(message) {
  addMessage(message, 'me');
  // Small delay so it feels like Maria is typing
  setTimeout(function () {
    var reply = findReply(message);
    addMessage(reply.text, 'maria');
    addProductButtons(reply.products);
  }, 600);
}

function openMaria() {
  mariaChat.classList.add('open');
  mariaChat.setAttribute('aria-hidden', 'false');
  if (!mariaStarted) {
    mariaStarted = true;
    addMessage('Hi, I am Maria, your pharmacist assistant. What can I help you with today?', 'maria');
    var quickOptions = ['Headache', 'Cough', 'Sore throat', 'Stomach ache', 'Allergies'];
    if (window.mariaCollection) quickOptions.push('How does collection work?');
    for (var i = 0; i < quickOptions.length; i++) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = quickOptions[i];
      btn.addEventListener('click', function () {
        sendMessage(this.textContent);
      });
      chatQuick.appendChild(btn);
    }
  }
  chatInput.focus();
}

function closeMaria() {
  mariaChat.classList.remove('open');
  mariaChat.setAttribute('aria-hidden', 'true');
}

if (mariaChat) {
  mariaOpenBtn.addEventListener('click', openMaria);
  mariaCloseBtn.addEventListener('click', closeMaria);
  chatForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var message = chatInput.value.trim();
    if (message === '') return;
    chatInput.value = '';
    sendMessage(message);
  });
}
