

const LOGIN_PAGE = "index.html";
const MIN_PASSWORD_LENGTH = 5;
const CELL_LENGTH = 10;
const EMAIL_PATTERN = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const form        = document.getElementById('signUpPage');

const firstnameInput = document.getElementById('firstname');
const lastnameInput  = document.getElementById('lastname');
const emailInput     = document.getElementById('email');
const cellInput      = document.getElementById('cell');
const passwordInput  = document.getElementById('password');
const confirmInput   = document.getElementById('confirmpassword');

const firstNameCodeError   = document.getElementById('firstnameError');
const lastNameCodeError    = document.getElementById('lastnameError');
const emailCodeError       = document.getElementById('emailError');
const cellCodeError        = document.getElementById('cellError');
const passwordCodeError    = document.getElementById('passwordError');
const confirmPassCodeError = document.getElementById('confirmpassError');
const signUpError          = document.getElementById('signUpError');

const fields = [
    { input: firstnameInput, error: firstNameCodeError },
    { input: lastnameInput,  error: lastNameCodeError },
    { input: emailInput,     error: emailCodeError },
    { input: cellInput,      error: cellCodeError },
    { input: passwordInput,  error: passwordCodeError },
    { input: confirmInput,   error: confirmPassCodeError }
];

form.addEventListener('submit', handleSubmit);

// Clear a field's error as soon as the user starts fixing it
fields.forEach(({ input, error }) => {
    input.addEventListener('input', () => clearFieldError(input, error));
});

function handleSubmit(e){
    e.preventDefault();

    fields.forEach(({ input, error }) => clearFieldError(input, error));
    signUpError.innerText = '';

    let isValid = true;

    if (!validateRequired(firstnameInput, firstNameCodeError, 'First name')) isValid = false;
    if (!validateRequired(lastnameInput, lastNameCodeError, 'Last name')) isValid = false;
    if (!validateEmail(emailInput, emailCodeError)) isValid = false;
    if (!validateCell(cellInput, cellCodeError)) isValid = false;
    if (!validatePassword(passwordInput, passwordCodeError)) isValid = false;
    if (!validateConfirmPassword(passwordInput, confirmInput, confirmPassCodeError)) isValid = false;

    if (!isValid){
        return;
    }

    // No backend yet — this is where a real fetch() to a sign-up
    // API would go. For now, treat validated input as a successful
    // sign up and move on to the login page.
    window.location.href = LOGIN_PAGE;
}

function validateRequired(inputEl, errorEl, label){
    const value = inputEl.value.trim();

    if (value === ''){
        showFieldError(inputEl, errorEl, `${label} can't be left blank!`);
        return false;
    }

    return true;
}

function validateEmail(inputEl, errorEl){
    const value = inputEl.value.trim();

    if (value === ''){
        showFieldError(inputEl, errorEl, "Email can't be left blank!");
        return false;
    }

    if (!EMAIL_PATTERN.test(value)){
        showFieldError(inputEl, errorEl, 'Please enter a valid email address!');
        return false;
    }

    return true;
}

function validateCell(inputEl, errorEl){
    const value = inputEl.value.trim();

    if (value === ''){
        showFieldError(inputEl, errorEl, "Cell number can't be left blank!");
        return false;
    }

    if (!/^\d+$/.test(value)){
        showFieldError(inputEl, errorEl, 'Please enter numeric values only!');
        return false;
    }

    if (value.length !== CELL_LENGTH){
        showFieldError(inputEl, errorEl, `Cell number must be exactly ${CELL_LENGTH} digits!`);
        return false;
    }

    return true;
}

function validatePassword(inputEl, errorEl){
    const value = inputEl.value;

    if (value === ''){
        showFieldError(inputEl, errorEl, "Password can't be left blank!");
        return false;
    }

    if (value.length < MIN_PASSWORD_LENGTH){
        showFieldError(inputEl, errorEl, `Password must be at least ${MIN_PASSWORD_LENGTH} characters!`);
        return false;
    }

    return true;
}

function validateConfirmPassword(passwordEl, confirmEl, errorEl){
    const value = confirmEl.value;

    if (value === ''){
        showFieldError(confirmEl, errorEl, "Please confirm your password!");
        return false;
    }

    if (value !== passwordEl.value){
        showFieldError(confirmEl, errorEl, 'Passwords do not match!');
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