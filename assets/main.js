(function(){
  // قائمة الجوال
  var btn=document.querySelector('.menu-btn');
  var nav=document.querySelector('header nav');
  var wa=document.querySelector('.wa');
  var heroCta=document.querySelector('.hero');
  var heroCtaVisible=false;
  function syncWa(){
    if(!wa)return;
    var menuOpen=nav&&nav.classList.contains('open');
    wa.classList.toggle('wa-hide',!!(menuOpen||heroCtaVisible));
  }
  if(btn&&nav){
    var icon=btn.querySelector('path');
    var BARS='M4 7h16M4 12h16M4 17h16';
    var CROSS='M6 6L18 18M6 18L18 6';
    function setMenu(open){
      nav.classList.toggle('open',open);
      btn.setAttribute('aria-expanded',open?'true':'false');
      if(icon)icon.setAttribute('d',open?CROSS:BARS);
      syncWa();
    }
    btn.addEventListener('click',function(e){
      e.stopPropagation();
      setMenu(!nav.classList.contains('open'));
    });
    nav.querySelectorAll('a').forEach(function(a){
      a.addEventListener('click',function(){setMenu(false);});
    });
    // إغلاق القائمة عند اللمس خارجها أو بزر Esc أو عند تكبير الشاشة
    document.addEventListener('click',function(e){
      if(nav.classList.contains('open')&&!nav.contains(e.target))setMenu(false);
    });
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&nav.classList.contains('open')){setMenu(false);btn.focus();}
    });
    window.addEventListener('resize',function(){
      if(window.innerWidth>820&&nav.classList.contains('open'))setMenu(false);
    });
  }

  // إخفاء زر واتساب العائم أثناء ظهور الواجهة الرئيسية (فيها زر واتساب أصلاً) حتى لا يغطي نصوصها
  if(wa&&heroCta&&'IntersectionObserver' in window){
    new IntersectionObserver(function(entries){
      heroCtaVisible=entries[0].isIntersecting;
      syncWa();
    }).observe(heroCta);
  }

  // تبويبات الخدمات
  var tabs=document.querySelectorAll('.svc-tab');
  var panels=document.querySelectorAll('.svc-panel');
  tabs.forEach(function(t){
    t.addEventListener('click',function(){
      var i=t.getAttribute('data-i');
      tabs.forEach(function(x){
        var on=x===t;
        x.classList.toggle('on',on);
        x.setAttribute('aria-selected',on?'true':'false');
      });
      panels.forEach(function(p){
        p.classList.toggle('on',p.getAttribute('data-i')===i);
      });
    });
  });

  // زر النسخ
  var toast=document.querySelector('.toast');
  var timer;
  function showToast(msg){
    if(!toast)return;
    toast.textContent=msg||toast.getAttribute('data-ok')||'تم النسخ';
    toast.classList.add('show');
    clearTimeout(timer);
    timer=setTimeout(function(){toast.classList.remove('show');},1800);
  }
  function fallbackCopy(text){
    var ta=document.createElement('textarea');
    ta.value=text;ta.style.position='fixed';ta.style.opacity='0';
    document.body.appendChild(ta);ta.select();
    try{document.execCommand('copy');}catch(e){}
    document.body.removeChild(ta);
  }
  document.querySelectorAll('[data-copy]').forEach(function(b){
    b.addEventListener('click',function(){
      var text=b.getAttribute('data-copy');
      if(navigator.clipboard&&window.isSecureContext){
        navigator.clipboard.writeText(text).then(function(){showToast();},function(){fallbackCopy(text);showToast();});
      }else{fallbackCopy(text);showToast();}
    });
  });

  // ظهور العناصر عند التمرير
  var items=document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}
      });
    },{threshold:.12,rootMargin:'0px 0px -40px 0px'});
    items.forEach(function(el){io.observe(el);});
  }else{
    items.forEach(function(el){el.classList.add('in');});
  }

  // السنة في الفوتر
  var yr=document.getElementById('yr');
  if(yr)yr.textContent=new Date().getFullYear();
})();
