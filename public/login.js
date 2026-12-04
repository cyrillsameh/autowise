var msg = document.getElementById("msg");
var forms = {
  login: document.getElementById("loginForm"),
  register: document.getElementById("registerForm")
};

document.querySelectorAll(".tab").forEach(function (t) {
  t.onclick = function () {
    document.querySelectorAll(".tab").forEach(function (x) {
      x.classList.toggle("on", x === t);
      x.setAttribute("aria-selected", x === t);
    });
    forms.login.hidden = t.dataset.tab !== "login";
    forms.register.hidden = t.dataset.tab !== "register";
    msg.textContent = "";
  };
});

function send(url, body, btn) {
  msg.textContent = "";
  btn.disabled = true;
  return fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    })
    .then(function (r) {
      return r.json().then(function (d) {
        if (!r.ok) throw new Error(d.error || "Something went wrong");
        return d;
      });
    })
    .then(function () {
      location.href = "/";
    })
    .catch(function (e) {
      msg.textContent = e.message === "Failed to fetch" ? "Cannot reach the server. Start it with: node server.js" : e.message;
      btn.disabled = false;
    });
}
forms.login.addEventListener("submit", function (e) {
  e.preventDefault();
  var f = e.target;
  send("/api/auth/login", {
    username: f.username.value,
    password: f.password.value
  }, f.querySelector("button"));
});
forms.register.addEventListener("submit", function (e) {
  e.preventDefault();
  var f = e.target;
  if (f.password.value !== f.confirm.value) {
    msg.textContent = "The two passwords do not match";
    return;
  }
  send("/api/auth/register", {
    name: f.name.value,
    phone: f.phone.value,
    username: f.username.value,
    password: f.password.value
  }, f.querySelector("button"));
});