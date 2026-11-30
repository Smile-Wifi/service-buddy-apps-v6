(function(){
  var KEY='sb_theme';
  function apply(t){ document.documentElement.setAttribute('data-theme',t); localStorage.setItem(KEY,t);
    document.querySelectorAll('.theme-opt').forEach(function(b){ b.classList.toggle('active', b.dataset.theme===t); });
    var lbl=document.getElementById('currentThemeLabel'); if(lbl) lbl.textContent = t;
  }
  window.SBTheme={apply:apply, get:function(){return localStorage.getItem(KEY)||'teal'}};
  document.addEventListener('DOMContentLoaded',function(){
    apply(window.SBTheme.get());
    document.querySelectorAll('.theme-opt').forEach(function(b){ b.addEventListener('click',function(){ apply(b.dataset.theme); }); });
  });
})();

/* Hamburger panel */
document.addEventListener("DOMContentLoaded",function(){
  document.querySelectorAll(".sb-hamburger").forEach(function(b){ b.addEventListener("click",function(){ document.querySelector(".sb-panel").classList.add("open"); document.querySelector(".sb-overlay").classList.add("open"); }); });
  document.querySelectorAll(".sb-overlay,.sb-panel .close").forEach(function(b){ b.addEventListener("click",function(){ document.querySelector(".sb-panel").classList.remove("open"); document.querySelector(".sb-overlay").classList.remove("open"); }); });
});
