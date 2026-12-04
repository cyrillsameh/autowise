var SERVICES = {
  "Oil change": 800,
  "Brake inspection": 1200,
  "Tyre rotation": 400,
  "AC check": 900,
  "Full service": 5000
};
var CARS = [],
  db = {
    clients: []
  },
  filter = "All",
  role = null,
  isAdmin = false;

/* ---------- talking to the server (AJAX with fetch) ---------- */
function api(url, opts) {
  return fetch(url, opts).then(function (r) {
    return r.json().then(function (d) {
      if (!r.ok) {
        if (r.status === 401) location.href = "/login.html";
        throw new Error(d.error || "Request failed");
      }
      return d;
    });
  });
}

function post(url, body) {
  return api(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
}

function refreshClients() {
  if (role === "customer") return refreshMine();
  if (!role) return Promise.resolve();
  return api("/api/clients").then(function (l) {
    db.clients = l;
    renderClients();
  });
}

function loadCars() {
  return api("/api/cars").then(function (c) {
    CARS = c;
    fillCarSelects();
    renderCars();
    rentQuote();
  });
}

function setSession(u) {
  role = u.role;
  isAdmin = role === "admin";
  var staffish = isAdmin || role === "staff";
  document.getElementById("clients").hidden = !staffish;
  document.getElementById("navClients").hidden = !staffish;
  document.getElementById("navClients").textContent = isAdmin ? "Admin" : "Staff";
  document.getElementById("mine").hidden = role !== "customer";
  document.getElementById("navMine").hidden = role !== "customer";
  document.getElementById("adminTools").hidden = !isAdmin;
  document.getElementById("dashTitle").textContent = isAdmin ? "Admin dashboard" : "Staff dashboard";
  document.getElementById("who").textContent = u.name + " (" + role + ")";
  document.getElementById("adminName").textContent = "Signed in as " + u.username + ". " + (isAdmin ? "You can manage cars and accounts and view every client record." : "You can view client records.");
  if (role === "customer")["rentForm", "driveForm", "serviceForm", "buyForm"].forEach(function (id) { // customers book under their own details
    ["name", "phone"].forEach(function (n) {
      var i = document.getElementById(id)[n];
      i.defaultValue = n === "name" ? u.name : u.phone;
      i.value = i.defaultValue;
      i.readOnly = true;
    });
  });
  renderCars();
  refreshClients().catch(fail);
  if (isAdmin) refreshUsers().catch(fail);
}

function refreshMine() {
  return api("/api/my").then(function (l) {
    document.getElementById("mineList").innerHTML = l.length ? '<article class="client"><ul>' + l.map(function (r) {
      return '<li><span><span class="tag">' + esc(r.kind) + "</span>" + esc(r.car) + '</span><span class="meta">' + esc(r.detail) + " · " + money(r.amount) + "</span></li>";
    }).join("") + "</ul></article>" : '<p class="meta">No bookings yet. Pick a car above to get started.</p>';
  });
}

function refreshUsers() {
  return api("/api/users").then(function (l) {
    document.getElementById("staffList").innerHTML = l.map(function (u) {
      return "<li><span>" + esc(u.username) + ' <span class="meta">(' + esc(u.role) + (u.name ? ", " + esc(u.name) : "") + ")</span></span>" + (u.role !== "admin" ? '<button class="linkbtn" data-deluser="' + esc(u.username) + '">Remove</button>' : "") + "</li>";
    }).join("");
  });
}

function fail(e) {
  toast(e.message === "Failed to fetch" ? "Cannot reach the server. Start it with: node server.js" : e.message);
}

/* ---------- helpers ---------- */
function money(n) {
  return "EGP " + Number(n).toLocaleString("en-US");
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;"
    } [c];
  });
}

function toast(m) {
  var t = document.getElementById("toast");
  t.textContent = m;
  t.classList.add("show");
  setTimeout(function () {
    t.classList.remove("show");
  }, 3500);
}

function carById(id) {
  return CARS.find(function (c) {
    return c.id == id;
  });
}

function go(sel, id) {
  document.querySelector(sel + " .carSel").value = id;
  document.querySelector(sel).scrollIntoView();
}

/* ---------- rendering ---------- */
function renderCars() {
  var types = ["All"].concat(CARS.map(function (c) {
    return c.type;
  }).filter(function (t, i, a) {
    return a.indexOf(t) === i;
  }));
  document.getElementById("filters").innerHTML = types.map(function (t) {
    return '<button class="chip' + (t === filter ? " on" : "") + '" data-t="' + esc(t) + '">' + esc(t) + "</button>";
  }).join("");
  document.getElementById("carGrid").innerHTML = CARS.filter(function (c) {
    return filter === "All" || c.type === filter;
  }).map(function (c) {
    return '<article class="car"><div class="pic">' + (c.image ? '<img src="' + esc(c.image) + '" alt="' + esc(c.name) + '" loading="lazy">' : "") + '</div><div class="body"><h3>' + esc(c.name) + '</h3><span class="meta">' + esc(c.type) + '</span><span class="price">' + money(c.price) + '</span><span class="meta">or ' + money(c.rent) + ' per day</span><div class="row"><button class="btn" data-buy="' + c.id + '">Buy</button><button class="btn ghost" data-rent="' + c.id + '">Rent</button><button class="btn ghost" data-drive="' + c.id + '">Test drive</button></div>' + (isAdmin ? '<button class="linkbtn" data-del="' + c.id + '">Delete car</button>' : "") + '</div></article>';
  }).join("");
}

function renderClients() {
  var q = document.getElementById("search").value.toLowerCase();
  var list = db.clients.filter(function (c) {
    return c.name.toLowerCase().indexOf(q) > -1 || c.phone.indexOf(q) > -1;
  });
  document.getElementById("clientList").innerHTML = list.length ? list.map(function (c) {
    var total = c.records.reduce(function (s, r) {
      return s + r.amount;
    }, 0);
    return '<article class="client"><h3>' + esc(c.name) + '</h3><div class="meta">' + esc(c.phone) + " · " + c.records.length + " records · " + money(total) + "</div><ul>" + c.records.map(function (r) {
      return '<li><span><span class="tag">' + esc(r.kind) + "</span>" + esc(r.car) + '</span><span class="meta">' + esc(r.detail) + "</span></li>";
    }).join("") + "</ul></article>";
  }).join("") : '<p class="meta">No clients match. Make a booking to add one.</p>';
}

function fillCarSelects() {
  document.querySelectorAll(".carSel").forEach(function (s) {
    s.innerHTML = CARS.map(function (c) {
      return '<option value="' + c.id + '">' + esc(c.name) + "</option>";
    }).join("");
  });
}

/* ---------- live price quotes (display only, the server calculates the real amount) ---------- */
function rentQuote() {
  var f = document.getElementById("rentForm"),
    s = new Date(f.start.value),
    e = new Date(f.end.value);
  var days = Math.round((e - s) / 864e5),
    info = document.getElementById("rentInfo"),
    tot = document.getElementById("rentTotal");
  var car = carById(f.car.value);
  if (!car || !f.start.value || !f.end.value || days < 1) {
    info.textContent = "Return date must be after pick-up";
    tot.textContent = "EGP 0";
    return 0;
  }
  var t = days * car.rent;
  if (days >= 7) t = Math.round(t * .9);
  info.textContent = days + " day" + (days > 1 ? "s" : "") + (days >= 7 ? " (10% off)" : "");
  tot.textContent = money(t);
  return t;
}

function svcQuote() {
  var p = SERVICES[document.getElementById("svcType").value];
  document.getElementById("svcPrice").textContent = money(p);
  return p;
}

/* ---------- events ---------- */
document.addEventListener("click", function (e) {
  var d = e.target.dataset;
  if (d.t) {
    filter = d.t;
    renderCars();
  }
  if (d.buy) {
    var c = carById(d.buy),
      dlg = document.getElementById("buyDlg");
    dlg.dataset.car = c.id;
    document.getElementById("buyTitle").textContent = "Buy the " + c.name;
    document.getElementById("buyTotal").textContent = money(c.price);
    dlg.showModal();
  }
  if (d.rent) {
    go("#rent", d.rent);
    rentQuote();
  }
  if (d.drive) go("#drive", d.drive);
  if (d.deluser && confirm("Remove account " + d.deluser + "?")) api("/api/users/" + encodeURIComponent(d.deluser), {
    method: "DELETE"
  }).then(refreshUsers).then(function () {
    toast("Account removed");
  }).catch(fail);
  if (d.del && confirm("Delete this car?")) api("/api/cars/" + d.del, {
    method: "DELETE"
  }).then(loadCars).then(function () {
    toast("Car deleted");
  }).catch(fail);
});
document.getElementById("buyCancel").onclick = function () {
  document.getElementById("buyDlg").close();
};

document.getElementById("buyForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var f = e.target,
    dlg = document.getElementById("buyDlg");
  post("/api/purchases", {
      name: f.name.value,
      phone: f.phone.value,
      carId: dlg.dataset.car,
      payment: f.pay.value
    })
    .then(function (r) {
      dlg.close();
      toast("Purchase confirmed: " + r.record.car);
      f.reset();
      return refreshClients();
    }).catch(fail);
});
document.getElementById("rentForm").addEventListener("input", rentQuote);
document.getElementById("rentForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var f = e.target;
  if (!rentQuote()) return;
  post("/api/rentals", {
      name: f.name.value,
      phone: f.phone.value,
      carId: f.car.value,
      start: f.start.value,
      end: f.end.value
    })
    .then(function (r) {
      toast("Rental reserved. Total " + money(r.record.amount));
      f.reset();
      rentQuote();
      return refreshClients();
    }).catch(fail);
});
document.getElementById("driveForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var f = e.target;
  post("/api/test-drives", {
      name: f.name.value,
      phone: f.phone.value,
      carId: f.car.value,
      date: f.date.value,
      time: f.time.value
    })
    .then(function (r) {
      toast("Test drive booked for " + r.record.date + " at " + r.record.detail);
      f.reset();
      return refreshClients();
    }).catch(fail);
});
document.getElementById("svcType").addEventListener("change", svcQuote);
document.getElementById("serviceForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var f = e.target;
  post("/api/services", {
      name: f.name.value,
      phone: f.phone.value,
      car: f.car.value,
      type: f.type.value,
      date: f.date.value
    })
    .then(function (r) {
      toast("Service booked for " + r.record.date);
      f.reset();
      svcQuote();
      return refreshClients();
    }).catch(fail);
});
document.getElementById("search").addEventListener("input", renderClients);

/* ---------- log out ---------- */
document.getElementById("adminBtn").onclick = function () {
  post("/api/auth/logout", {}).then(function () {
    location.href = "/login.html";
  }).catch(fail);
};

function shrink(file) { // make the photo at most 1000px wide before uploading it
  return new Promise(function (resolve) {
    var img = new Image(),
      url = URL.createObjectURL(file);
    img.onload = function () {
      var k = Math.min(1, 1000 / img.width),
        c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(function (b) {
        resolve(b || file);
      }, "image/jpeg", .85);
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}
document.getElementById("carForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var f = e.target,
    file = f.photo.files[0];
  var step = file ? shrink(file).then(function (blob) {
    return api("/api/uploads", {
      method: "POST",
      headers: {
        "Content-Type": blob.type
      },
      body: blob
    });
  }) : Promise.resolve({
    path: ""
  });
  step.then(function (up) {
      return post("/api/cars", {
        name: f.name.value,
        type: f.type.value,
        price: f.price.value,
        rent: f.rent.value,
        image: up.path
      });
    })
    .then(function () {
      toast("Car added");
      f.reset();
      return loadCars();
    }).catch(fail);
});
document.getElementById("staffForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var f = e.target;
  post("/api/users", {
      username: f.username.value,
      password: f.password.value
    })
    .then(function () {
      toast("Staff account created");
      f.reset();
      return refreshUsers();
    }).catch(fail);
});

/* ---------- start ---------- */
document.getElementById("svcType").innerHTML = Object.keys(SERVICES).map(function (k) {
  return "<option>" + k + "</option>";
}).join("");
svcQuote();
document.getElementById("heroCar").innerHTML = '<img src="images/hero.jpg" alt="Our team">';
var today = new Date().toISOString().slice(0, 10);
document.querySelectorAll('input[type="date"]').forEach(function (i) {
  i.min = today;
});
Promise.all([api("/api/cars"), api("/api/auth/me")]).then(function (r) {
  CARS = r[0];
  fillCarSelects();
  renderCars();
  rentQuote();
  if (r[1].role) setSession(r[1]);
  else location.href = "/login.html";
}).catch(fail);