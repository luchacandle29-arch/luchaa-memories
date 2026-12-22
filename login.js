
const loginForm = document.getElementById("loginForm");
const loginButton = document.getElementById("loginButton");
const loginStatus = document.getElementById("loginStatus");

async function checkSession() {

    const { data, error } =
        await supabaseClient.auth.getSession();

    if (!error && data.session) {
        window.location.replace("gallery.html");
    }

}

checkSession();

loginForm.addEventListener("submit", async event => {

    event.preventDefault();

    const email = document
        .getElementById("email").value.trim();

    const password = document
        .getElementById("password").value;

    loginButton.disabled = true;
    loginButton.textContent = "Prijavljivanje...";
    loginStatus.textContent = "";

    try {

        const { error } =
            await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

        if (error) {

            loginStatus.textContent =
                "Prijava nije uspjela. Provjerite podatke.";

            return;

        }

        window.location.replace("gallery.html");

    } catch (error) {

        console.error(error);

        loginStatus.textContent =
            "Došlo je do greške. Pokušajte ponovo.";

    } finally {

        loginButton.disabled = false;
        loginButton.textContent = "Otvori moj album ♡";

    }

});
