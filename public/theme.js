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

/* panel-dark-fix */
document.addEventListener("DOMContentLoaded",function(){
  var panel=document.querySelector(".sb-panel"), overlay=document.querySelector(".sb-overlay");
  if(!panel||!overlay) return;
  document.querySelectorAll(".sb-hamburger").forEach(function(b){ b.onclick=function(e){ e.stopPropagation(); panel.classList.add("open"); overlay.classList.add("open"); }; });
  overlay.onclick=function(){ panel.classList.remove("open"); overlay.classList.remove("open"); };
  var c=panel.querySelector(".close"); if(c) c.onclick=function(){ panel.classList.remove("open"); overlay.classList.remove("open"); };
  document.addEventListener("keydown",function(e){ if(e.key==="Escape"){ panel.classList.remove("open"); overlay.classList.remove("open"); } });
});
