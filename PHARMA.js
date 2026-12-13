

// There is no backend on this page, so "correct" credentials
// are checked against this demo account. Replace VALID_CREDENTIALS
// with a real server-side check (e.g. a fetch() call to your login
// API) as soon as this is wired up to a backend.
const VALID_CREDENTIALS = {
    username: "153057",
    password: "headpbq10"
};

const HOME_PAGE = "HOME.html";
const MIN_LENGTH = 5;

const form            = document.getElementById('loginPage');
const usernameInput   = document.getElementById('username');
const passwordInput   = document.getElementById('password');
const usernameError   = document.getElementById('usernnameError');
const passwordError   = document.getElementById('passwordError');
const loginError      = document.getElementById('loginError');

form.addEventListener('submit', handleSubmit);

// Clear a field's error as soon as the user starts fixing it
usernameInput.addEventListener('input', () => clearFieldError(usernameInput, usernameError));
passwordInput.addEventListener('input', () => clearFieldError(passwordInput, passwordError));

function handleSubmit(e){
    e.preventDefault();

    clearFieldError(usernameInput, usernameError);
    clearFieldError(passwordInput, passwordError);
    loginError.innerText = '';

    const isUsernameValid = validateField(usernameInput, usernameError, 'Username');
    const isPasswordValid = validateField(passwordInput, passwordError, 'Password');

    if (!isUsernameValid || !isPasswordValid){
        return;
    }

    checkCredentials(usernameInput.value.trim(), passwordInput.value.trim());
}

function validateField(inputEl, errorEl, label){
    const value = inputEl.value.trim();

    if (value === ''){
        showFieldError(inputEl, errorEl, `${label} can't be left blank!`);
        return false;
    }

    if (value.length < MIN_LENGTH){
        showFieldError(inputEl, errorEl, `${label} must be at least ${MIN_LENGTH} characters!`);
        return false;
    }

    return true;
}

function showFieldError(inputEl, errorEl, message){
    errorEl.innerText = message;
    inputEl.classList.add('invalid');
    inputEl.setAttribute('aria-invalid', 'true');
}

function clearFieldError(inputEl, errorEl){
    errorEl.innerText = '';
    inputEl.classList.remove('invalid');
    inputEl.removeAttribute('aria-invalid');
}

function checkCredentials(username, password){
    const isCorrect =
        username === VALID_CREDENTIALS.username &&
        password === VALID_CREDENTIALS.password;

    if (isCorrect){
        window.location.href = HOME_PAGE;
        return;
    }

    loginError.innerText = 'Incorrect username or password. Please try again.';
    passwordInput.value = '';
    passwordInput.focus();
}