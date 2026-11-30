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
  var panel=document.querySelector(".sb-panel"), overlay=document.querySelector(".sb-overlay"), btn=document.querySelector(".sb-hamburger");
  if(!panel||!overlay||!btn) return;
  btn.addEventListener("click",function(){ panel.classList.add("open"); overlay.classList.add("open"); });
  overlay.addEventListener("click",function(){ panel.classList.remove("open"); overlay.classList.remove("open"); });
  var c=panel.querySelector(".close"); if(c) c.addEventListener("click",function(){ panel.classList.remove("open"); overlay.classList.remove("open"); });
});
