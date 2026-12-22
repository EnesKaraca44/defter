(() => {
  const D = window.DEFTER;
  const $ = (id) => document.getElementById(id);
  const GUN_MS = 86400000;

  // "2026-02-14" -> yerel saatle Date (saat dilimi kaymasın diye elle)
  const tarihOku = (s) => { const [y, a, g] = s.split("-").map(Number); return new Date(y, a - 1, g); };
  const anahtar = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const gunFarki = (a, b) => Math.round((b - a) / GUN_MS);
  const uzunTarih = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long" });
  const kisaTarih = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long" });
  const ayAdi = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" });

  const baslangic = tarihOku(D.baslangic);
  const bitis = tarihOku(D.bitis);
  const anilar = [...D.anilar].sort((x, y) => x.tarih.localeCompare(y.tarih));
  const aniGunleri = new Map(anilar.map((a) => [a.tarih, a]));

  // ---------- Medya ----------
  // Şifreli (GitHub) sürümünde D.coz vardır: dosya ekrana yaklaşınca inip çözülür.
  // Normal sürümde dosya yolu doğrudan kullanılır.
  const bekleyen = new WeakMap();
  const yaklasan = D.coz && new IntersectionObserver((girdiler) => {
    girdiler.forEach((g) => {
      if (!g.isIntersecting) return;
      yaklasan.unobserve(g.target);
      D.coz(bekleyen.get(g.target)).then(
        (u) => { g.target.src = u; },
        () => g.target.dispatchEvent(new Event("error"))
      );
    });
  }, { rootMargin: "900px 0px" });
  function resimYukle(img, yol) {
    if (!D.coz) { img.src = yol; return; }
    bekleyen.set(img, yol);
    yaklasan.observe(img);
  }

  // ---------- Kilit ----------
  function kilitKontrol() {
    if (!D.kilit || !D.kilit.acik || sessionStorage.getItem("defter-acik") === "1") return defteriAc();
    $("kilit").hidden = false;
    $("kilit-soru").textContent = D.kilit.soru;
    const kart = document.querySelector(".kilit-kart");
    D.kilit.secenekler.forEach((metin, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = metin;
      b.addEventListener("click", () => {
        if (i === D.kilit.dogru) {
          sessionStorage.setItem("defter-acik", "1");
          $("kilit").hidden = true;
          defteriAc();
        } else {
          $("kilit-hata").textContent = D.kilit.hata;
          $("kilit-hata").hidden = false;
          kart.classList.remove("salla");
          void kart.offsetWidth; // sallanmayı her yanlışta yeniden başlat
          kart.classList.add("salla");
        }
      });
      $("kilit-secenekler").appendChild(b);
    });
  }

  // ---------- Kapak ----------
  function kapak() {
    document.title = D.baslik;
    $("kapak-isimler").textContent = D.isimler.join(" & ");
    $("kapak-baslik").textContent = D.baslik;
    $("kapak-tarih").textContent = `${kisaTarih.format(baslangic)} ${baslangic.getFullYear()} — ${kisaTarih.format(bitis)} ${bitis.getFullYear()}`;

    const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
    const gun = Math.max(0, gunFarki(baslangic, bugun));
    const fotoSayisi = anilar.reduce((t, a) => t + (a.fotolar || []).length, 0);
    sayacSay($("sayac-gun"), gun);
    sayacSay($("sayac-ani"), anilar.length);
    sayacSay($("sayac-foto"), fotoSayisi);
  }

  function sayacSay(el, hedef) {
    const sure = 1600, t0 = performance.now();
    const adim = (t) => {
      const p = Math.min(1, (t - t0) / sure);
      el.textContent = Math.round(hedef * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(adim);
    };
    requestAnimationFrame(adim);
  }

  // ---------- Yıl ızgarası ----------
  function yilIzgarasi() {
    const kutu = $("yil-izgara");
    let ayKutusu = null, sonAy = "";
    for (let d = new Date(baslangic); d <= bitis; d.setDate(d.getDate() + 1)) {
      const ay = `${d.getFullYear()}-${d.getMonth()}`;
      if (ay !== sonAy) {
        sonAy = ay;
        const satir = document.createElement("div");
        satir.className = "ay";
        satir.innerHTML = `<div class="ay-ad"></div><div class="ay-gunler"></div>`;
        satir.firstChild.textContent = ayAdi.format(d);
        kutu.appendChild(satir);
        ayKutusu = satir.lastChild;
      }
      const k = anahtar(d);
      const ani = aniGunleri.get(k);
      const nokta = document.createElement(ani ? "button" : "span");
      nokta.className = "gun";
      const kacinci = gunFarki(baslangic, d) + 1;
      nokta.dataset.ipucu = `${kisaTarih.format(d)} · ${kacinci}. gün`;
      if (ani) {
        nokta.classList.add("dolu");
        nokta.setAttribute("aria-label", nokta.dataset.ipucu);
        nokta.addEventListener("click", () => $("ani-" + k).scrollIntoView({ behavior: "smooth" }));
      }
      if (k === D.baslangic || k === D.bitis) nokta.classList.add("ozel");
      ayKutusu.appendChild(nokta);
    }
  }

  // ---------- Anılar ----------
  const tumFotolar = []; // ışık kutusu için sıralı liste

  function youtubeKimligi(url) {
    const m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
    return m && m[1];
  }

  function aniKarti(a) {
    const d = tarihOku(a.tarih);
    const kacinci = gunFarki(baslangic, d) + 1;
    const el = document.createElement("article");
    el.className = "ani";
    el.id = "ani-" + a.tarih;

    const ust = document.createElement("div");
    ust.innerHTML = `<div class="ani-gun"></div><div class="ani-tarih"></div>`;
    ust.querySelector(".ani-gun").textContent = `${kacinci}. günümüz`;
    ust.querySelector(".ani-tarih").textContent = uzunTarih.format(d);
    el.appendChild(ust);

    if (a.not) {
      const not = document.createElement("p");
      not.className = "ani-not";
      not.textContent = a.not;
      el.appendChild(not);
    }

    const fotolar = (a.fotolar || []).map((f) => (typeof f === "string" ? { src: f } : f));
    if (fotolar.length) {
      const grup = document.createElement("div");
      grup.className = "polaroidler";
      fotolar.forEach((f) => {
        const sira = tumFotolar.push({ src: f.src, yazi: f.yazi || `${kisaTarih.format(d)} ${d.getFullYear()} · ${kacinci}. günümüz` }) - 1;
        const kart = document.createElement("button");
        kart.className = "polaroid" + (fotolar.length === 1 ? " tek" : "");
        kart.innerHTML = `<span class="bant"></span>`;
        const img = new Image();
        if (!D.coz) img.loading = "lazy";
        img.alt = f.yazi || kisaTarih.format(d);
        resimYukle(img, f.src);
        // uzun ekran görüntülerinin üst kısmı (tarih, isim) görünsün
        img.onload = () => { if (img.naturalHeight / img.naturalWidth > 1.6) img.style.objectPosition = "top"; };
        img.onerror = () => {
          const yt = document.createElement("div");
          yt.className = "yer-tutucu";
          yt.textContent = "fotoğraf buraya";
          img.replaceWith(yt);
        };
        kart.appendChild(img);
        kart.addEventListener("click", () => isikKutusuAc(sira));
        grup.appendChild(kart);
      });
      el.appendChild(grup);
    }

    (a.videolar || []).forEach((v) => {
      const cerceve = document.createElement("div");
      cerceve.className = "video";
      const yt = youtubeKimligi(v);
      if (yt) {
        const f = document.createElement("iframe");
        f.src = `https://www.youtube-nocookie.com/embed/${yt}?rel=0`;
        f.loading = "lazy";
        f.allow = "accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen";
        f.allowFullscreen = true;
        cerceve.appendChild(f);
      } else if (D.coz) {
        cerceve.appendChild(videoKapagi(v));
      } else {
        const vid = document.createElement("video");
        vid.controls = true;
        vid.preload = "metadata";
        vid.playsInline = true;
        vid.src = v + "#t=0.1"; // ilk kareyi kapak olarak göster
        vid.addEventListener("loadedmetadata", () => {
          if (vid.videoHeight > vid.videoWidth) vid.classList.add("dikey");
        });
        vid.addEventListener("error", () => {
          const yt = document.createElement("div");
          yt.className = "yer-tutucu video-yer";
          yt.textContent = "video buraya";
          vid.replaceWith(yt);
        });
        cerceve.appendChild(vid);
      }
      el.appendChild(cerceve);
    });

    return el;
  }

  // Şifreli sürümde video, kapağına dokununca iner ve oynar.
  function videoKapagi(v) {
    const kapak = document.createElement("button");
    kapak.type = "button";
    kapak.className = "video-kapak";
    kapak.setAttribute("aria-label", "Videoyu oynat");
    const img = new Image();
    img.alt = "";
    img.onload = () => { if (img.naturalHeight > img.naturalWidth) kapak.classList.add("dikey"); };
    const isaret = document.createElement("span");
    isaret.textContent = "▶";
    kapak.append(img, isaret);
    resimYukle(img, "afis:" + v);

    kapak.addEventListener("click", async () => {
      if (kapak.disabled) return;
      kapak.disabled = true;
      isaret.textContent = "…";
      try {
        const adres = await D.coz(v, (oran) => { isaret.textContent = "%" + Math.round(oran * 100); });
        const vid = document.createElement("video");
        vid.controls = true;
        vid.playsInline = true;
        vid.poster = img.src;
        if (kapak.classList.contains("dikey")) vid.classList.add("dikey");
        vid.src = adres;
        kapak.replaceWith(vid);
        vid.play().catch(() => {}); // telefon izin vermezse kendi ▶ düğmesi görünür
      } catch {
        isaret.textContent = "↻";
        kapak.disabled = false;
      }
    });
    return kapak;
  }

  function anilariCiz() {
    const kutu = $("anilar");
    anilar.forEach((a) => kutu.appendChild(aniKarti(a)));

    const gozcu = new IntersectionObserver((girdiler) => {
      girdiler.forEach((g) => {
        if (g.isIntersecting) { g.target.classList.add("gorundu"); gozcu.unobserve(g.target); }
      });
    }, { threshold: 0.12 });
    kutu.querySelectorAll(".ani").forEach((el) => gozcu.observe(el));
  }

  // ---------- Işık kutusu ----------
  let suanki = 0;
  function isikKutusuAc(i) {
    suanki = (i + tumFotolar.length) % tumFotolar.length;
    const { src } = tumFotolar[suanki], sira = suanki;
    if (D.coz) {
      $("ik-resim").removeAttribute("src");
      D.coz(src).then((u) => { if (suanki === sira) $("ik-resim").src = u; }, () => {});
    } else {
      $("ik-resim").src = src;
    }
    $("ik-yazi").textContent = tumFotolar[suanki].yazi;
    if ($("isikkutusu").hidden) {
      // telefonun geri tuşu önce bu ekranı kapatsın, siteden çıkmasın
      history.pushState({ isikkutusu: true }, "");
      $("isikkutusu").hidden = false;
    }
  }
  function isikKutusuKapat() {
    if ($("isikkutusu").hidden) return;
    if (history.state && history.state.isikkutusu) history.back(); // popstate kapatır
    else $("isikkutusu").hidden = true;
  }
  window.addEventListener("popstate", () => { $("isikkutusu").hidden = true; });
  $("ik-kapat").onclick = isikKutusuKapat;
  $("ik-don").onclick = isikKutusuKapat;
  $("ik-geri").onclick = () => isikKutusuAc(suanki - 1);
  $("ik-ileri").onclick = () => isikKutusuAc(suanki + 1);
  $("isikkutusu").addEventListener("click", (e) => { if (e.target.id === "isikkutusu") isikKutusuKapat(); });
  document.addEventListener("keydown", (e) => {
    if ($("isikkutusu").hidden) return;
    if (e.key === "Escape") isikKutusuKapat();
    if (e.key === "ArrowLeft") isikKutusuAc(suanki - 1);
    if (e.key === "ArrowRight") isikKutusuAc(suanki + 1);
  });
  // telefonda kaydırarak geçiş
  let dokunX = null;
  $("isikkutusu").addEventListener("touchstart", (e) => { dokunX = e.touches[0].clientX; }, { passive: true });
  $("isikkutusu").addEventListener("touchend", (e) => {
    if (dokunX === null) return;
    const fark = e.changedTouches[0].clientX - dokunX;
    if (Math.abs(fark) > 50) isikKutusuAc(suanki + (fark < 0 ? 1 : -1));
    dokunX = null;
  });

  // ---------- Mektup & müzik ----------
  function mektup() {
    if (!D.sonMektup) { $("mektup").hidden = true; return; }
    $("mektup-metin").textContent = D.sonMektup.metin;
    $("mektup-imza").textContent = D.sonMektup.imza || "";
  }

  // Arka plan şarkısı: site açılınca başlar, bir video oynarken susar,
  // videolar durunca kaldığı yerden devam eder. ♪ düğmesiyle tamamen kapatılabilir.
  function muzik() {
    if (!D.muzik) return;
    const ses = $("muzik"), dugme = $("muzik-dugme");
    const HEDEF_SES = 0.6;
    const calanVideolar = new Set();
    let kullaniciKapatti = false, solma = null;

    ses.preload = "auto";
    ses.volume = 0;
    ses.addEventListener("error", () => { dugme.hidden = true; });
    dugme.hidden = false;
    if (D.coz) D.coz(D.muzik).then((u) => { ses.src = u; cal(); }, () => { dugme.hidden = true; });
    else ses.src = D.muzik;

    // sesi yumuşakça aç/kapat
    function sesiGetir(hedef, bitince) {
      clearInterval(solma);
      let adim = 0; // iPhone ses seviyesini değiştirtmez; orada sonsuza dek beklemesin
      solma = setInterval(() => {
        const fark = hedef - ses.volume;
        if (Math.abs(fark) <= 0.04 || ++adim > 25) {
          ses.volume = hedef;
          clearInterval(solma);
          if (bitince) bitince();
        } else {
          ses.volume = Math.min(1, Math.max(0, ses.volume + Math.sign(fark) * 0.04));
        }
      }, 40);
    }
    function cal() {
      if (kullaniciKapatti || calanVideolar.size || !ses.src) return;
      ses.play().then(() => {
        dokunusBirak();
        if (kullaniciKapatti || calanVideolar.size) { ses.pause(); return; }
        dugme.classList.add("caliyor");
        sesiGetir(HEDEF_SES);
      }).catch(() => {});
    }
    function sustur() {
      dugme.classList.remove("caliyor");
      sesiGetir(0, () => ses.pause());
    }

    dugme.onclick = () => {
      if (dugme.classList.contains("caliyor")) { kullaniciKapatti = true; sustur(); }
      else { kullaniciKapatti = false; cal(); }
    };

    // Videolar oynayınca sus, hepsi durunca devam et
    document.addEventListener("play", (e) => {
      if (e.target.tagName !== "VIDEO") return;
      calanVideolar.add(e.target);
      sustur();
    }, true);
    const videoDurdu = (e) => {
      if (e.target.tagName !== "VIDEO") return;
      calanVideolar.delete(e.target);
      if (!calanVideolar.size) cal();
    };
    document.addEventListener("pause", videoDurdu, true);
    document.addEventListener("ended", videoDurdu, true);

    // Tarayıcılar sesi ancak bir dokunuştan sonra açtırır. Kilit ekranındaki
    // cevap düğmesi bu dokunuş sayılır; kilit yoksa ilk dokunuşta başlar.
    // Şarkı gerçekten başlayana kadar her dokunuşta yeniden denenir.
    ["pointerdown", "keydown", "touchend"].forEach((t) => document.addEventListener(t, ilkDokunus, true));
    cal();
    function ilkDokunus(e) {
      if (e.target === dugme) return; // düğmenin kendi işi var
      if (ses.paused) cal();
    }
    function dokunusBirak() {
      ["pointerdown", "keydown", "touchend"].forEach((t) => document.removeEventListener(t, ilkDokunus, true));
    }
  }

  function defteriAc() {
    $("defter").hidden = false;
    kapak();
    yilIzgarasi();
    anilariCiz();
    mektup();
    muzik();
  }

  kilitKontrol();
})();
