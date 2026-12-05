/* Applique le thème enregistré avant le premier paint (évite le flash),
   et câble les bascules [data-theme-toggle] des pages statiques. */
(function () {
  var KEY = "taka-theme";
  function current() {
    try { return localStorage.getItem(KEY) === "dark" ? "dark" : "light"; } catch (e) { return "light"; }
  }
  function apply(theme) {
    var root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    var btns = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      btns[i].setAttribute("aria-label", theme === "dark" ? "Activer le thème clair" : "Activer le thème sombre");
      btns[i].textContent = theme === "dark" ? "☀" : "☾";
    }
  }
  apply(current());

  document.addEventListener("click", function (e) {
    var el = e.target;
    while (el && el !== document.body) {
      if (el.hasAttribute && el.hasAttribute("data-theme-toggle")) {
        var next = current() === "dark" ? "light" : "dark";
        try { localStorage.setItem(KEY, next); } catch (err) {}
        apply(next);
        e.preventDefault();
        return;
      }
      el = el.parentElement;
    }
  });

  document.addEventListener("DOMContentLoaded", function () { apply(current()); });
})();
