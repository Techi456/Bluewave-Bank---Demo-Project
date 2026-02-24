// ---------------------------------------------------------
// 🔥 CONFIG FIREBASE (INSERISCI LA TUA CONFIGURAZIONE QUI)
// ---------------------------------------------------------
firebase.initializeApp({
  apiKey: "AIzaSyAUPPbdl4Z5aSQfkwW1pMx-1n1kbJDWtWU",
  authDomain: "bluewave-bank.firebaseapp.com",
  projectId: "bluewave-bank",
  storageBucket: "bluewave-bank.firebasestorage.app",
  messagingSenderId: "892359219611",
  appId: "1:892359219611:web:10f7f93b73873812e9293e",
  measurementId: "G-344J98WSQ6"
});

const db = firebase.firestore();

let currentUserId = null;
let isAdmin = false;

// ---------------------------------------------------------
// LOGIN
// ---------------------------------------------------------
function login() {
    const user = document.getElementById("username").value;
    const pass = document.getElementById("password").value;

    db.collection("utenti").doc(user).get().then(doc => {
        if (!doc.exists) return alert("Utente non trovato");

        const data = doc.data();
        if (data.password !== pass) return alert("Password errata");

        currentUserId = user;
        isAdmin = (user === "admin");

        document.getElementById("login-box").classList.add("hidden");

        if (isAdmin) loadAdminPanel();
        else loadUserPanel();
    });
}

// ---------------------------------------------------------
// CARICA PANNELLO UTENTE
// ---------------------------------------------------------
function loadUserPanel() {
    db.collection("utenti").doc(currentUserId).get().then(doc => {
        const data = doc.data();

        document.getElementById("user-name").innerText = data.nome + " " + data.cognome;
        document.getElementById("user-saldo").innerText = data.saldo;

        const movList = document.getElementById("user-movimenti");
        movList.innerHTML = "";

        data.movimenti.forEach(m => {
            if (typeof m === "string") {
                let li = document.createElement("li");
                li.innerText = m;
                movList.appendChild(li);
            }
        });

        document.getElementById("user-panel").classList.remove("hidden");
    });
}

// ---------------------------------------------------------
// INVIA SOLDI (UTENTE)
// ---------------------------------------------------------
function sendMoney() {
    const to = document.getElementById("send-to").value;
    const amount = Number(document.getElementById("send-amount").value);

    if (!to || !amount) return alert("Compila tutto");

    const refFrom = db.collection("utenti").doc(currentUserId);
    const refTo = db.collection("utenti").doc(to);

    db.runTransaction(async t => {
        const dFrom = (await t.get(refFrom)).data();
        const dTo = (await t.get(refTo)).data();

        if (!dTo) throw "Destinatario non trovato";
        if (dFrom.saldo < amount) throw "Saldo insufficiente";

        t.update(refFrom, {
            saldo: dFrom.saldo - amount,
            movimenti: [...dFrom.movimenti, `- ${amount}€ a ${to}`]
        });

        t.update(refTo, {
            saldo: dTo.saldo + amount,
            movimenti: [...dTo.movimenti, `+ ${amount}€ da ${currentUserId}`]
        });
    })
    .then(() => {
        const receipt = {
            tipo: "transazione",
            stato: "successo",
            da: currentUserId,
            a: to,
            importo: amount,
            ruolo_mittente: "utente",
            timestamp: new Date().toISOString()
        };

        askReceiptAndDownload(receipt, `ricevuta_${currentUserId}_${Date.now()}.json`);
        alert("Transazione completata");
        loadUserPanel();
    })
    .catch(err => {
        const receipt = {
            tipo: "transazione",
            stato: "fallita",
            da: currentUserId,
            a: to,
            importo: amount,
            errore: err.toString(),
            ruolo_mittente: "utente",
            timestamp: new Date().toISOString()
        };

        askReceiptAndDownload(receipt, `ricevuta_fallita_${currentUserId}_${Date.now()}.json`);
        alert(err);
    });
}

// ---------------------------------------------------------
// MOSTRA SEZIONI ADMIN
// ---------------------------------------------------------
function showAdminSection(section) {
    document.getElementById("admin-send").classList.add("hidden");
    document.getElementById("admin-create").classList.add("hidden");

    if (section === "send") {
        document.getElementById("admin-send").classList.remove("hidden");
    } else {
        document.getElementById("admin-create").classList.remove("hidden");
    }
}

// ---------------------------------------------------------
// CARICA PANNELLO ADMIN
// ---------------------------------------------------------
function loadAdminPanel() {
    document.getElementById("admin-panel").classList.remove("hidden");

    const list = document.getElementById("admin-users");
    list.innerHTML = "";

    db.collection("utenti").get().then(snapshot => {
        snapshot.forEach(doc => {
            let li = document.createElement("li");
            li.innerText = doc.id;
            list.appendChild(li);
        });
    });
}

// ---------------------------------------------------------
// INVIA SOLDI (ADMIN)
// ---------------------------------------------------------
function adminSendMoney() {
    const to = document.getElementById("admin-send-to").value;
    const amount = Number(document.getElementById("admin-send-amount").value);

    if (!to || !amount) return alert("Compila tutto");

    const refTo = db.collection("utenti").doc(to);

    db.runTransaction(async t => {
        const dTo = (await t.get(refTo)).data();
        if (!dTo) throw "Destinatario non trovato";

        t.update(refTo, {
            saldo: dTo.saldo + amount,
            movimenti: [...dTo.movimenti, `+ ${amount}€ (Admin)`]
        });
    })
    .then(() => {
        const receipt = {
            tipo: "transazione_admin",
            stato: "successo",
            da: "ADMIN",
            a: to,
            importo: amount,
            ruolo_mittente: "admin",
            timestamp: new Date().toISOString()
        };

        askReceiptAndDownload(receipt, `ricevuta_admin_${Date.now()}.json`);
        alert("Transazione completata");
        loadAdminPanel();
    })
    .catch(err => {
        const receipt = {
            tipo: "transazione_admin",
            stato: "fallita",
            da: "ADMIN",
            a: to,
            importo: amount,
            errore: err.toString(),
            ruolo_mittente: "admin",
            timestamp: new Date().toISOString()
        };

        askReceiptAndDownload(receipt, `ricevuta_admin_fallita_${Date.now()}.json`);
        alert(err);
    });
}

// ---------------------------------------------------------
// CREA UTENTE
// ---------------------------------------------------------
function createUser() {
    const id = document.getElementById("new-username").value;
    const nome = document.getElementById("new-nome").value;
    const cognome = document.getElementById("new-cognome").value;
    const telefono = document.getElementById("new-telefono").value;
    const saldo = Number(document.getElementById("new-saldo").value);
    const password = document.getElementById("new-password").value;

    if (!id || !nome || !cognome || !telefono || !password) {
        return alert("Compila tutti i campi");
    }

    db.collection("utenti").doc(id).set({
        nome,
        cognome,
        telefono,
        saldo,
        password,
        movimenti: []
    })
    .then(() => {
        alert("Utente creato");
        loadAdminPanel();
    });
}

// ---------------------------------------------------------
// LOGOUT
// ---------------------------------------------------------
function logout() {
    currentUserId = null;
    isAdmin = false;

    document.getElementById("user-panel").classList.add("hidden");
    document.getElementById("admin-panel").classList.add("hidden");
    document.getElementById("login-box").classList.remove("hidden");
}

// ---------------------------------------------------------
// RICEVUTE JSON
// ---------------------------------------------------------
function downloadReceipt(data, filename = "ricevuta.json") {
    const json = JSON.stringify(data, null, 4);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();

    URL.revokeObjectURL(url);
}

function askReceiptAndDownload(data, filename) {
    const want = confirm("Vuoi scaricare la ricevuta della transazione?");
    if (want) downloadReceipt(data, filename);
}

// ---------------------------------------------------------
// 🔥 OPZIONE B — FIX AUTOMATICO MOVIMENTI CORROTTI
// ---------------------------------------------------------
function fixMovimenti() {
    db.collection("utenti").get().then(snapshot => {
        snapshot.forEach(doc => {
            let data = doc.data();
            let fixed = data.movimenti.filter(m => typeof m === "string");

            db.collection("utenti").doc(doc.id).update({ movimenti: fixed });
        });
    });

    alert("Movimenti ripuliti da valori corrotti");

    document.addEventListener("DOMContentLoaded", () => {
    const pass = document.getElementById("password");
    const toggle = document.getElementById("togglePassword");

    toggle.addEventListener("click", () => {
        if (pass.type === "password") {
            pass.type = "text";
            toggle.textContent = "🙈";
        } else {
            pass.type = "password";
            toggle.textContent = "👁️";
        }
    });
});

document.addEventListener("DOMContentLoaded", () => {
    const pass = document.getElementById("password");
    const toggle = document.getElementById("togglePassword");
    const eyeIcon = document.getElementById("eyeIcon");

    if (!pass || !toggle || !eyeIcon) return;

    let visible = false;

    toggle.addEventListener("click", () => {
        visible = !visible;
        pass.type = visible ? "text" : "password";

        // cambia icona (occhio / occhio barrato)
        eyeIcon.innerHTML = visible
            ? '<path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a20.3 20.3 0 0 1 4.23-5.47M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a20.3 20.3 0 0 1-4.22 5.46M14.12 9.88A3 3 0 0 1 9.88 14.12M1 1l22 22" />'
            : '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"></path><circle cx="12" cy="12" r="3"></circle>';
    });
});

}
