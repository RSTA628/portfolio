(() => {
  "use strict";

  // The local server stores 24-column integer coordinates. Keep the extra half
  // steps separately so existing layouts and older local servers stay compatible.
  const grid48 = window.portfolioGrid = {
    // Shared by the site, live canvas and inspector. Resolve each property independently.
    siteType(appearance, styles, prefix) {
      const basic=appearance?.moduleStyles?.basic;
      const defaults={
        fontFamily:basic?.fontFamily||appearance?.fontFamily||'"Microsoft YaHei", "PingFang SC", sans-serif',
        fontWeight:String(basic?.textWeight||appearance?.bodyFontWeight||300)
      };
      const current=styles[prefix+"site"];
      return {fontFamily:current?.fontFamily||defaults.fontFamily,fontWeight:current?.fontWeight||defaults.fontWeight};
    },
    // Resolve paint independently from typography and geometry, one property at a time.
    buttonIds(prefix,state,el) {
      const base=prefix+"ui:"+state+":";
      return {all:base+"all",role:base+"role:"+el.dataset.ui,item:base+"item:"+el.dataset.uiKey};
    },
    buttonRule(styles,prefix,state,el,scope="item") {
      const hover=state==="hover", role=el.dataset.ui;
      const root=el.ownerDocument.documentElement.style;
      const color=(name,fallback)=>root.getPropertyValue(name).trim()||fallback;
      const rule={fill:"#ffffff",fillAlpha:0,stroke:"#000000",strokeAlpha:100,strokeWidth:0};
      if(!hover&&["nav","status","language"].includes(role))rule.autoInk=1;
      if(["nav","status","language","filter"].includes(role)){
        Object.assign(rule,{strokeWidth:1});
        if(hover)Object.assign(rule,{fill:"#666666",fillAlpha:100,stroke:"#666666"});
      }else if(role==="social"){
        const invert=hover&&el.hasAttribute("data-social");
        Object.assign(rule,{fillAlpha:invert?100:0,stroke:"#ffffff",strokeWidth:1,strokeAlpha:hover?100:40});
      }else if(role==="resume"){
        rule.fill=hover?color("--button-surface-hover-bg","#d0d0cc"):color("--button-surface-bg","#f9f9f7");
        rule.fillAlpha=100;
      }else if(role==="brand"){
        rule.fill=color("--brand-bg","#f9f9f7");
        if(el.classList.contains("has-image"))rule.fillAlpha=100;
        else if(!hover)rule.autoInk=1;
      }else if(role==="close"){
        rule.fill=hover?"#ffffff":"#f9f9f7";rule.fillAlpha=hover?100:92;
      }
      if(hover){
        // Resting text uses the typography rules. Only hover ink belongs to button paint.
        rule.ink=({
          social:el.hasAttribute("data-social")?"#000000":"#ffffff",
          resume:color("--button-surface-hover-text","#191919"),
          brand:color("--brand-text","#191919"),
          close:"#171717",back:color("--ink","#191919"),
          mail:color("--button-primary-hover-text","#ffffff")
        })[role]||"#ffffff";
      }
      const source={};
      for(const [level,id] of Object.entries(grid48.buttonIds(prefix,state,el))){
        const values=styles[id];
        if(values)for(const k of Object.keys(rule)){
          // Keep mobile text links and slide numbers frameless unless styled explicitly.
          if(k==="strokeWidth"&&level==="all"&&scope!=="all"&&
             (role==="pager"||(prefix==="phone:"&&(role==="mail"||role==="back"))))continue;
          const value=values[k];
          if(value==null)continue;
          if(k==="fill"||k==="stroke"||k==="ink"){
            if(!/^#[a-f0-9]{6}$/i.test(value))continue;
            rule[k]=value;
          }else{
            if(!Number.isFinite(+value))continue;
            rule[k]=Math.min(k==="strokeWidth"?16:100,Math.max(0,+value));
          }
          source[k]=level;
        }
        if(scope===level)break;
      }
      return {rule,source};
    },
    buttonInk(hex,alpha) {
      return hex+Math.round(alpha*255/100).toString(16).padStart(2,"0");
    },
    textRules(styles,prefix,section,role,key) {
      const rule={},source={};
      for(const [level,name] of [["section",section],["role",role],["item",key]]){
        if(!name)continue;
        for(const device of ["",prefix]){
          const id=device+level+":"+name;
          const values=styles[id];
          if(!values)continue;
          Object.assign(rule,values);
          for(const prop of Object.keys(values))source[prop]=id;
        }
      }
      const box=prefix+"box:"+grid48.frameKey(key);
      if(styles[box]?.fontSize){
        rule.fontSize=styles[box].fontSize;
        source.fontSize=box;
      }
      return {rule,source};
    },
    // Keep both captions in the persisted text map, including on older local servers.
    resumeLabel(strings,language) {
      const english=language==="en",field=english?"textResumeButton":"textResumeButtonZh";
      return {field,value:strings?.[field]?.trim() || (english?"Resume ↗":"查看简历 ↗")};
    },
    contactLimits(phone) {
      const width=phone?390:1440;
      return {w:[phone?270:720,width],h:[phone?280:320,2400],
        x:[-width/2,width/2],y:[phone?-60:-120,800],zoom:[50,250]};
    },
    heroLimits(phone) {
      const width = phone ? 390 : 1440;
      return {w:[phone ? 270 : 720, width], h:[phone ? 300 : 320, 2400], x:[-width/2,width/2], y:[phone?-66:-120,800], zoom:[100,250]};
    },
    pitch(w) {
      const x=(w+8)/48;
      return {x, y:(Math.max(20,Math.round(2*x-8))+8)/2};
    },
    get(project, styles) {
      const l=project.layout, extra=styles["pc:grid/"+project.id]||{};
      const bit=k=>Number(extra[k])===1?1:0;
      return {col:2*l.col-1+bit("x"),row:2*l.row-1+bit("y"),
        colSpan:2*l.colSpan+bit("w"),rowSpan:2*l.rowSpan+bit("h")};
    },
    put(project, styles, l) {
      project.layout={col:Math.ceil(l.col/2),row:Math.ceil(l.row/2),
        colSpan:Math.floor(l.colSpan/2),rowSpan:Math.floor(l.rowSpan/2)};
      const key="pc:grid/"+project.id;
      const extra={x:(l.col-1)%2,y:(l.row-1)%2,w:l.colSpan%2,h:l.rowSpan%2};
      if(Object.values(extra).some(Boolean))styles[key]=extra;
      else delete styles[key];
    },
    // Only frame geometry belongs to the carousel. Content and item styles keep the slide ID.
    frameKey(key) {
      const caption=/^project\/[^/]+\/(title|tags)$/.exec(key);
      if(caption)return "cardCaption/"+caption[1];
      const match=/^slide\/[^/]+\/(title|meta)$/.exec(key);
      return match ? "heroCaption/"+match[1] : key;
    },
    shareCaptions(styles, slides) {
      for(const device of ["pc:", "phone:"]){
        // Old corner drags saved a proportional size over the actual language type setting.
        // Explicit typography lives under item/role, not the frame.
        const language=styles[device+"box:ui/languageButton"];
        if(language)delete language.fontSize;
        for(const field of ["title","meta"]){
          const shared=device+"box:heroCaption/"+field;
          for(const slide of slides||[]){
            const old=device+"box:slide/"+slide.id+"/"+field;
            if(!styles[old])continue;
            // On first load use the first saved frame in carousel order.
            styles[shared]??=styles[old];
            delete styles[old];
          }
        }
      }
      return styles;
    },
    read(c) {
      const s=c.enText?.static||{};
      const keys=Object.keys(s).filter(k=>/^__studio_\d+$/.test(k)).sort();
      const styles=c.visualStyles||JSON.parse(keys.map(k=>s[k]).join("")||"{}");
      keys.forEach(k=>delete s[k]);delete c.visualStyles;
      return grid48.shareCaptions(styles,c.heroSlides);
    },
    pack(content,styles,revision) {
      const result=structuredClone(content);
      if(!Object.keys(styles).length)return result;
      if(revision)result.visualStyles=styles;
      else{
        const chunks=JSON.stringify(styles).match(/[\s\S]{1,3500}/gu)||[];
        if(chunks.length+Object.keys(result.enText.static).length>200)throw Error("样式数量超出旧服务容量，请重启本地后台。");
        chunks.forEach((part,i)=>result.enText.static["__studio_"+String(i).padStart(4,"0")]=part);
      }
      return result;
    }
  };
  if(document.currentScript?.hasAttribute("data-grid-only"))return;
  const studio = window.portfolioStudio;
  const data = window.siteData;
  if (!data) {
    console.error("未找到 window.siteData，请检查 content.js 是否在 app.js 之前加载。");
    return;
  }

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  function setText(selector, value) {
    const element = $(selector);
    if (!element) return;
    element.textContent = value ?? "";
    element.style.whiteSpace = "pre-wrap";
  }

  function setHref(element, url, fallback = "#") {
    if (!element) return;
    element.href = typeof url === "string" && url.trim() ? url.trim() : fallback;
  }

  function hasManualLayout(project) {
    const layout = project?.layout;
    return layout && [layout.col, layout.row, layout.colSpan, layout.rowSpan].every(Number.isFinite);
  }

  function getPalette(item) {
    return Array.isArray(item.colors) && item.colors.length >= 2 ? item.colors : ["#48545b", "#d7cbb8"];
  }

  function buildMedia(item, className, eager = false) {
    const media = document.createElement("div");
    media.className = className;
    media.style.setProperty("--c1", getPalette(item)[0]);
    media.style.setProperty("--c2", getPalette(item)[1]);
    media.dataset.coverStyle = String(item.coverStyle || 1);

    if (item.image) {
      const image = document.createElement("img");
      image.loading = eager ? "eager" : "lazy";
      image.alt = item.alt || item.title || "";
      image.src = item.image;
      image.decoding = "async";
      media.appendChild(image);
      media.classList.add("has-image");
      return media;
    }

    const shape = document.createElement("div");
    shape.className = "media-shape";
    for (let index = 0; index < 4; index += 1) {
      const span = document.createElement("span");
      shape.appendChild(span);
    }
    media.appendChild(shape);
    return media;
  }

function applyAppearanceOverrides() {
  const appearance = window.portfolioAppearance;
  if (!appearance) return;
  const rootStyle = document.documentElement.style;
  const colorPattern = /^#[0-9a-f]{6}$/i;

  rootStyle.setProperty("--body-font-style", appearance.bodyFontStyle === "italic" ? "italic" : "normal");
  rootStyle.setProperty("--heading-font-style", appearance.headingFontStyle === "italic" ? "italic" : "normal");
  if (Number.isFinite(Number(appearance.fontSize))) {
    const size = Math.min(24, Math.max(12, Number(appearance.fontSize)));
    rootStyle.setProperty("--base-font-size", size + "px");
  }
  if (Number.isFinite(Number(appearance.headingScale))) {
    const scale = Math.min(180, Math.max(50, Number(appearance.headingScale))) / 100;
    rootStyle.setProperty("--heading-scale", String(scale));
  }
  if (colorPattern.test(appearance.backgroundColor || "")) rootStyle.setProperty("--paper", appearance.backgroundColor);
  if (colorPattern.test(appearance.textColor || "")) rootStyle.setProperty("--ink", appearance.textColor);
  if (colorPattern.test(appearance.paginationColor || "")) rootStyle.setProperty("--pagination-color", appearance.paginationColor);
  if (colorPattern.test(appearance.paginationActive || "")) rootStyle.setProperty("--pagination-active", appearance.paginationActive);
  if (colorPattern.test(appearance.paginationTrack || "")) rootStyle.setProperty("--pagination-track", appearance.paginationTrack);
  if (colorPattern.test(appearance.heroTextColor || "")) rootStyle.setProperty("--hero-text", appearance.heroTextColor);
  if (colorPattern.test(appearance.heroBackgroundColor || "")) rootStyle.setProperty("--hero-background", appearance.heroBackgroundColor);
  if (Number.isFinite(Number(appearance.heroBackgroundOpacity))) {
    const opacity = Math.min(100, Math.max(0, Number(appearance.heroBackgroundOpacity))) / 100;
    rootStyle.setProperty("--hero-background-opacity", String(opacity));
  }
  if (Number.isFinite(Number(appearance.heroHeadingScale))) {
    const heroScale = Math.min(180, Math.max(50, Number(appearance.heroHeadingScale))) / 100;
    rootStyle.setProperty("--hero-heading-scale", String(heroScale));
  }
  const heroColors = [["carouselTextColor", "--carousel-text"], ["projectTextColor", "--project-text"], ["aboutTextColor", "--about-text"], ["contactTextColor", "--contact-text"]];
  heroColors.forEach(([key, variable]) => { if (colorPattern.test(appearance[key] || "")) rootStyle.setProperty(variable, appearance[key]); });
  if (colorPattern.test(appearance.contactBackgroundColor || "")) rootStyle.setProperty("--contact-background", appearance.contactBackgroundColor);
  if (Number.isFinite(Number(appearance.contactEmailSize))) rootStyle.setProperty("--contact-email-size", Math.min(48, Math.max(12, Number(appearance.contactEmailSize))) + "px");
  for(const name of ["hero","carousel","project","about","contact"]){
    rootStyle.setProperty("--"+name+"-heading-style",appearance[name+"HeadingStyle"]==="italic"?"italic":"normal");
  }
  const moduleScales = [
    ["carouselHeadingScale", "--carousel-heading-scale"],
    ["projectHeadingScale", "--project-heading-scale"],
    ["aboutHeadingScale", "--about-heading-scale"],
    ["contactHeadingScale", "--contact-heading-scale"]
  ];
  moduleScales.forEach(([key, variable]) => {
    if (Number.isFinite(Number(appearance[key]))) {
      const scale = Math.min(180, Math.max(50, Number(appearance[key]))) / 100;
      rootStyle.setProperty(variable, String(scale));
    }
  });

  const buttonColors = [
    ["buttonSurfaceBg", "--button-surface-bg"],
    ["buttonSurfaceText", "--button-surface-text"],
    ["buttonSurfaceHoverBg", "--button-surface-hover-bg"],
    ["buttonSurfaceHoverText", "--button-surface-hover-text"],
    ["buttonPrimaryBg", "--button-primary-bg"],
    ["buttonPrimaryText", "--button-primary-text"],
    ["buttonPrimaryHoverBg", "--button-primary-hover-bg"],
    ["buttonPrimaryHoverText", "--button-primary-hover-text"]
  ];
  buttonColors.forEach(([key, variable]) => {
    if (colorPattern.test(appearance[key] || "")) rootStyle.setProperty(variable, appearance[key]);
  });
  if (Number.isFinite(Number(appearance.buttonRadius))) {
    const radius = Math.min(999, Math.max(0, Number(appearance.buttonRadius)));
    rootStyle.setProperty("--button-radius", radius + "px");
  }
  if (colorPattern.test(appearance.languageBackgroundColor || "")) rootStyle.setProperty("--language-bg", appearance.languageBackgroundColor);
  if (colorPattern.test(appearance.languageTextColor || "")) rootStyle.setProperty("--language-text", appearance.languageTextColor);
  if (colorPattern.test(appearance.languageHoverBackgroundColor || "")) rootStyle.setProperty("--language-hover-bg", appearance.languageHoverBackgroundColor);
  if (colorPattern.test(appearance.languageHoverTextColor || "")) rootStyle.setProperty("--language-hover-text", appearance.languageHoverTextColor);
  if (Number.isFinite(Number(appearance.languageFontSize))) rootStyle.setProperty("--language-font-size", Math.min(24, Math.max(8, Number(appearance.languageFontSize))) + "px");
  if (Number.isFinite(Number(appearance.languageWidth))) rootStyle.setProperty("--language-width", Math.min(160, Math.max(40, Number(appearance.languageWidth))) + "px");
  if (Number.isFinite(Number(appearance.languageHeight))) rootStyle.setProperty("--language-height", Math.min(80, Math.max(28, Number(appearance.languageHeight))) + "px");
  if (Number.isFinite(Number(appearance.languageRadius))) rootStyle.setProperty("--language-radius", Math.min(999, Math.max(0, Number(appearance.languageRadius))) + "px");

  if (colorPattern.test(appearance.brandBackgroundColor || "")) rootStyle.setProperty("--brand-bg", appearance.brandBackgroundColor);
  if (colorPattern.test(appearance.brandTextColor || "")) rootStyle.setProperty("--brand-text", appearance.brandTextColor);
  if (Number.isFinite(Number(appearance.brandFontSize))) rootStyle.setProperty("--brand-font-size", Math.min(30, Math.max(8, Number(appearance.brandFontSize))) + "px");
  if (Number.isFinite(Number(appearance.brandWidth))) rootStyle.setProperty("--brand-width", Math.min(200, Math.max(24, Number(appearance.brandWidth))) + "px");
  if (Number.isFinite(Number(appearance.brandHeight))) rootStyle.setProperty("--brand-height", Math.min(120, Math.max(24, Number(appearance.brandHeight))) + "px");
  if (Number.isFinite(Number(appearance.brandRadius))) rootStyle.setProperty("--brand-radius", Math.min(999, Math.max(0, Number(appearance.brandRadius))) + "px");

  const moduleStyles = appearance.moduleStyles || {};
  const modulePrefixes = { basic: "basic", topline: "topline", availability: "availability", hero: "hero", carousel: "carousel", projects: "project", dialog: "dialog", about: "about", contact: "contact", filters: "filters" };
  Object.entries(modulePrefixes).forEach(([sourceKey, prefix]) => {
    const style = moduleStyles[sourceKey];
    if (!style) return;
    if (Number.isFinite(Number(style.titleScale))) rootStyle.setProperty("--" + prefix + "-title-scale", String(Math.min(200, Math.max(40, Number(style.titleScale))) / 100));
    rootStyle.setProperty("--" + prefix + "-title-style", style.titleStyle === "italic" ? "italic" : "normal");
    if (/^#[0-9a-f]{6}$/i.test(style.titleColor || "")) rootStyle.setProperty("--" + prefix + "-title-color", style.titleColor);
    if (Number.isFinite(Number(style.textSize))) rootStyle.setProperty("--" + prefix + "-text-size", Math.min(32, Math.max(8, Number(style.textSize))) + "px");
    rootStyle.setProperty("--" + prefix + "-text-style", style.textStyle === "italic" ? "italic" : "normal");
    if (/^#[0-9a-f]{6}$/i.test(style.textColor || "")) rootStyle.setProperty("--" + prefix + "-text-color", style.textColor);
    ["label", "subheading", "lead", "approach", "dialogTitle", "dialogBody"].forEach((part) => {
      const cssPart = part === "dialogTitle" ? "title" : part === "dialogBody" ? "body" : part;
      const size = Number(style[part + "Size"]);
      if (Number.isFinite(size)) rootStyle.setProperty("--" + prefix + "-" + cssPart + "-size", Math.min(32, Math.max(8, size)) + "px");
      rootStyle.setProperty("--" + prefix + "-" + cssPart + "-style", style[part + "Style"] === "italic" ? "italic" : "normal");
      if (/^#[0-9a-f]{6}$/i.test(style[part + "Color"] || "")) rootStyle.setProperty("--" + prefix + "-" + cssPart + "-color", style[part + "Color"]);
    });
  });

  const basic = moduleStyles.basic;
  if (basic) {
    if (Number.isFinite(Number(basic.textSize))) rootStyle.setProperty("--base-font-size", Math.min(32, Math.max(8, Number(basic.textSize))) + "px");
    rootStyle.setProperty("--body-font-style", basic.textStyle === "italic" ? "italic" : "normal");
    if (/^#[0-9a-f]{6}$/i.test(basic.textColor || "")) rootStyle.setProperty("--ink", basic.textColor);
  }
}

function mergeContentOverrides(target, source) {
  Object.entries(source || {}).forEach(([key, value]) => {
    if (key === "version" || value === undefined) return;

    if (Array.isArray(value)) {
      target[key] = value.map((entry) => {
        if (entry && typeof entry === "object" && !Array.isArray(entry)) {
          return { ...entry, ...(Array.isArray(entry.tags) ? { tags: [...entry.tags] } : {}) };
        }
        return entry;
      });
      return;
    }

    if (value && typeof value === "object") {
      if (!target[key] || typeof target[key] !== "object" || Array.isArray(target[key])) target[key] = {};
      mergeContentOverrides(target[key], value);
      return;
    }

    target[key] = value;
  });
}

function applyContentOverrides() {
  if (window.contentOverrides) mergeContentOverrides(data, window.contentOverrides);
}

function getPortfolioLanguage() {
  if (studio) return studio.language;
  try { return localStorage.getItem("portfolio-language") === "en" ? "en" : "zh"; } catch (error) { return "zh"; }
}
function setPortfolioLanguage(language) {
  if (studio) return studio.switchLanguage(language);
  try { localStorage.setItem("portfolio-language", language === "en" ? "en" : "zh"); } catch (error) {}
  window.location.reload();
}
function parseEnglishList(value, fallback) {
  const items = String(value ?? "").split(/\r?\n|,|，|、/).map((item) => item.trim()).filter(Boolean);
  return items.length ? items : fallback;
}
function applyEnglishContent() {
  if (getPortfolioLanguage() !== "en") return;
  const en = data.enText && typeof data.enText === "object" ? data.enText : {};
  const staticText = en.static && typeof en.static === "object" ? en.static : {};
  const pick = (key, fallback) => staticText[key] || fallback;
  data.pageTitle = pick("textPageTitle", data.pageTitle);
  data.brandName = pick("textBrandName", data.brandName);
  data.brandMark = pick("textBrandMark", data.brandMark);
  data.footerName = pick("textFooterName", data.footerName);
  data.availability = pick("textAvailability", data.availability);
  data.nav = {
    ...(data.nav || {}),
    work: pick("textNavWork", data.nav?.work),
    about: pick("textNavAbout", data.nav?.about),
    contact: pick("textNavContact", data.nav?.contact)
  };
  data.topline = {
    ...(data.topline || {}),
    label: pick("textToplineLabel", data.topline?.label),
    year: pick("textToplineYear", data.topline?.year)
  };
  data.hero = {
    ...(data.hero || {}),
    lead: pick("textHeroLead", data.hero?.lead),
    accent: pick("textHeroAccent", data.hero?.accent),
    intro: pick("textHeroIntro", data.hero?.intro),
    role: pick("textHeroRole", data.hero?.role),
    location: pick("textHeroLocation", data.hero?.location)
  };
  data.works = {
    ...(data.works || {}),
    label: pick("textWorkLabel", data.works?.label),
    title: pick("textWorkTitle", data.works?.title)
  };
  data.about = {
    ...(data.about || {}),
    label: pick("textAboutLabel", data.about?.label),
    titleLead: pick("textAboutTitleLead", data.about?.titleLead),
    titleAccent: pick("textAboutTitleAccent", data.about?.titleAccent),
    approachLabel: pick("textAboutApproachLabel", data.about?.approachLabel),
    skillsLabel: pick("textAboutSkillsLabel", data.about?.skillsLabel),
    lead: pick("textAboutLead", data.about?.lead),
    approach: pick("textAboutApproach", data.about?.approach),
    skills: parseEnglishList(staticText.textAboutSkills, data.about?.skills || [])
  };
  data.contact = {
    ...(data.contact || {}),
    label: pick("textContactLabel", data.contact?.label),
    text: pick("textContactText", data.contact?.text)
  };
  const slideText = en.heroSlides && typeof en.heroSlides === "object" ? en.heroSlides : {};
  data.heroSlides = (data.heroSlides || []).map((slide) => {
    const translated = slide?.id ? slideText[slide.id] : null;
    return translated ? { ...slide, label: translated.label || slide.label, title: translated.title || slide.title, meta: translated.meta || slide.meta } : slide;
  });
  const projectText = en.projects && typeof en.projects === "object" ? en.projects : {};
  data.projects = (data.projects || []).map((project) => {
    const translated = project?.id ? projectText[project.id] : null;
    if (!translated) return project;
    return {
      ...project,
      title: translated.title || project.title,
      summary: translated.summary || project.summary,
      tags: Array.isArray(translated.tags) && translated.tags.length ? translated.tags : project.tags
    };
  });
  const filterText = en.filters && typeof en.filters === "object" ? en.filters : {};
  data.filters = data.filters || {};
  data.filters.items = (data.filters.items || []).map((item) => ({ ...item, label: filterText[item.key] || item.label || item.key }));
  data.filters.labels = { ...(data.filters.labels || {}) };
  data.filters.items.forEach((item) => { data.filters.labels[item.key] = item.label; });
  const socialText = en.socials && typeof en.socials === "object" ? en.socials : {};
  data.socials = (data.socials || []).map((social, index) => ({ ...social, label: socialText[String(index)] || social.label }));
  document.documentElement.lang = "en";
  setText(".skip-link", "Skip to main content");
  setText(".site-footer a", "Back to top ↑");
  const labels = {
    ".topbar": "Main navigation", "#brandMark": "Home", ".nav-pills": "Page navigation",
    "#languageToggle": "切换到中文", "#heroIndicators": "Choose a slide",
    "#projectFilters": "Filter projects", "#contact": "Contact", "#socialLinks": "Social links",
    "[data-close-dialog]": "Close project", "#resumeDialog": "Resume", "[data-close-resume]": "Close resume"
  };
  for (const [selector, label] of Object.entries(labels)) {
    $(selector)?.setAttribute("aria-label", label);
  }
}

function applyMediaOverrides() {
    const overrides = window.portfolioMedia;
    if (!overrides) return;

    const collections = [
      [overrides.hero, Array.isArray(data.heroSlides) ? data.heroSlides : []],
      [overrides.projects, Array.isArray(data.projects) ? data.projects : []]
    ];

    collections.forEach(([mediaGroup, items]) => {
      Object.entries(mediaGroup || {}).forEach(([index, media]) => {
        const item = items[Number(index)];
        if (!item || !media?.image) return;
        item.image = media.image;
        if (media.alt) item.alt = media.alt;
      });
    });
    data.brandImage = overrides.brand?.["0"] || null;
    data.contactBackgroundImage = overrides.contact?.["0"] || null;
    data.resumeZhImage = overrides.resume?.["0"] || null;
    data.resumeEnImage = overrides.resume?.["1"] || null;
  }

  function renderContactBackground() {
    const panel = $(".contact-panel"), record = data.contactBackgroundImage;
    if (!panel || !record?.image) return;
    const photo = document.createElement("img");
    photo.className = "contact-photo";
    photo.alt = "";
    photo.draggable = false;
    photo.src = record.image;
    panel.prepend(photo);
  }

  function styleContact() {
    const section = $("#contact"), panel = $(".contact-panel");
    if (!section || !panel) return;
    const styles = visualStyles(), prefix = deviceKey()+"box:";
    const frame = styles[prefix+"contactFrame"] || {};
    const image = styles[prefix+"contactImage"] || {};
    const limits = grid48.contactLimits(narrow.matches);
    const clamp = (v,[min,max],fallback=0) => Math.min(max,Math.max(min,Number.isFinite(+v)?+v:fallback));
    const unit = limits.w[1];
    section.style.setProperty("--contact-side",frame.w ? (1-clamp(frame.w,limits.w)/unit)*50+"%" : "");
    section.style.setProperty("--contact-x",frame.x ? clamp(frame.x,limits.x)*100/unit+"vw" : "");
    section.style.setProperty("--contact-y",frame.y ? clamp(frame.y,limits.y)*100/unit+"vw" : "");
    section.toggleAttribute("data-width",Boolean(frame.w));
    panel.style.minHeight = frame.h ? clamp(frame.h,limits.h)+"px" : "";
    const photo = $(".contact-photo",panel);
    if (!photo) return;
    photo.style.setProperty("--zoom",clamp(image.w,limits.zoom,100)+"%");
    photo.style.setProperty("--focus-x",clamp(image.x,[0,100],50)+"%");
    photo.style.setProperty("--focus-y",clamp(image.y,[0,100],50)+"%");
    photo.style.objectFit = image.h==="contain" ? "contain" : "cover";
  }

  function renderResume() {
    let button = $("#resumeTrigger");
    // A native button consumes Space even when contenteditable. Only the editing
    // canvas uses a text container. Preview and the public page keep the button.
    if (studio?.editing && button) {
      const label = document.createElement("div");
      label.id = button.id;
      label.className = button.className;
      label.style.textAlign = "center";
      button.replaceWith(label);
      button = label;
    }
    const image = $("#resumeImage");
    const record = getPortfolioLanguage() === "en" ? data.resumeEnImage : data.resumeZhImage;
    if (button) {
      button.hidden = !record?.image;
      button.textContent = grid48.resumeLabel(data.enText?.static,getPortfolioLanguage()).value;
    }
    if (image && record?.image) {
      image.src = record.image;
      image.alt = record.alt || (getPortfolioLanguage() === "en" ? "Resume" : "简历");
    }
  }

  function renderIdentity() {
    document.title = data.pageTitle || "你的名字 — 作品与实验";
    const brandElement = $("#brandMark");
    const brandImage = data.brandImage;
    if (brandElement && brandImage?.image) {
      const image = document.createElement("img");
      image.src = brandImage.image;
      image.alt = brandImage.alt || data.brandName || data.brandMark || "品牌";
      brandElement.replaceChildren(image);
      brandElement.classList.add("has-image");
    } else if (brandElement) {
      brandElement.textContent = data.brandMark || data.brandName?.slice(0, 2) || "ME";
      brandElement.style.whiteSpace = "pre-wrap";
      brandElement.classList.remove("has-image");
    }
    setText("#navWorkLabel", data.nav?.work || "作品");
    setText("#navAboutLabel", data.nav?.about || "关于");
    setText("#navContactLabel", data.nav?.contact || "联系");
    setText("#availability", data.availability);
    setText("#showcaseLead", data.hero?.lead);
    setText("#showcaseAccent", data.hero?.accent);
    setText("#siteIntro", data.hero?.intro);
    setText("#heroRole", data.hero?.role);
    setText("#heroLocation", data.hero?.location);
    setText("#footerName", data.footerName || data.brandName);
    setText("#currentYear", String(new Date().getFullYear()));
    setText("#toplineLabel", data.topline?.label || "PORTFOLIO /");
    setText("#yearLabel", data.topline?.year || "2021 to --");

    setText("#contactLabel", data.contact?.label || "CONTACT / 04");
    setText("#contactText", data.contact?.text?.trimStart());
    const email = data.contact?.email || "hello@example.com";
    setText("#contactEmail", email);
    setHref($("#contactLink"), `mailto:${email}`);
  }

  function renderHeroCarousel() {
    const slidesRoot = $("#heroSlides");
    const indicatorsRoot = $("#heroIndicators");
    const slides = Array.isArray(data.heroSlides) ? data.heroSlides : [];
    if (!slidesRoot || !indicatorsRoot || !slides.length) return;

    let current = 0;
    let timer = null;
    let hasInitialized = false;
    const caption = $(".showcase-caption"), captions = [];
    const slideNodes = [];
    const indicatorNodes = [];
    const cleanupTimers = new WeakMap();
    let reduceMotion = document.documentElement.dataset.motion === "off";
    const handleMotionChange = (event) => {
      reduceMotion = !event.detail.enabled;
      if (reduceMotion) stopAutoplay();
      else startAutoplay();
    };
    document.addEventListener("motionchange", handleMotionChange);

    slides.forEach((slide, index) => {
      const fields = {};
      captions.push(fields);
      // Share grid tracks so a wrapped title never moves the next slide's text.
      for(const field of ["title","meta"]){
        const measure=document.createElement("span");
        measure.className="showcase-"+field;
        measure.setAttribute("aria-hidden","true");
        measure.dataset.measure="slide/"+slide.id+"/"+field;
        measure.dataset.caption=field==="title" ? slide.title||"" : [slide.label,slide.meta].filter(Boolean).join(" · ");
        fields[field]=measure;
        caption.append(measure);
      }
      const node = buildMedia(slide, "hero-slide", index === 0);
      node.dataset.coverStyle = String(slide.coverStyle || ((index % 4) + 1));
      slidesRoot.appendChild(node);
      slideNodes.push(node);

      const button = document.createElement("button");
      button.type = "button";
      button.className = "slide-indicator";
      button.setAttribute("aria-label", document.documentElement.lang === "en" ? `Show slide ${index + 1}: ${slide.title || "Untitled"}` : `查看首屏作品 ${index + 1}：${slide.title || "未命名"}`);
      button.innerHTML = `<span>0${index + 1}</span><i></i>`;
      button.addEventListener("click", () => {
        setActive(index);
        startAutoplay();
      });
      indicatorsRoot.appendChild(button);
      indicatorNodes.push(button);
    });

    function setActive(index) {
      const previous = current;
      const next = (index + slides.length) % slides.length;
      const shouldAnimate = hasInitialized && previous !== next;
      current = next;
      const slide = slides[current];

      slideNodes.forEach((node) => {
        const cleanupTimer = cleanupTimers.get(node);
        if (cleanupTimer) window.clearTimeout(cleanupTimer);
        cleanupTimers.delete(node);
        node.classList.remove("is-active", "is-leaving");
      });

      if (shouldAnimate) {
        const leavingNode = slideNodes[previous];
        leavingNode.classList.add("is-leaving");
        const cleanupTimer = window.setTimeout(() => {
          leavingNode.classList.remove("is-leaving");
          cleanupTimers.delete(leavingNode);
        }, 1000);
        cleanupTimers.set(leavingNode, cleanupTimer);
      }

      slideNodes[current].classList.add("is-active");
      hasInitialized = true;

      indicatorNodes.forEach((node, nodeIndex) => {
        node.classList.toggle("is-active", nodeIndex === current);
        node.setAttribute("aria-pressed", String(nodeIndex === current));
      });
      setText("#heroSlideIndex", `${String(current + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`);
      $("#heroSlideTitle").dataset.slide = slide.id;
      // The editor updates these values immediately, including unsaved text edits.
      setText("#heroSlideTitle", captions[current].title.dataset.caption);
      setText("#heroSlideMeta", captions[current].meta.dataset.caption);
      styleSlide(slide.id);
    }

    function stopAutoplay() {
      if (timer) window.clearInterval(timer);
      timer = null;
    }

    function startAutoplay() {
      stopAutoplay();
      if (studio?.editing || reduceMotion || document.hidden || slides.length < 2) return;
      timer = window.setInterval(() => setActive(current + 1), 3000);
    }

    document.addEventListener("visibilitychange", startAutoplay);

    setActive(0);
    startAutoplay();
  }

  let activeCategory = null;
  let lastFocusedElement = null;

  // Sample each cover once on load, independently of the card's size and position.
  function balanceCover(image, media) {
    const sample = document.createElement("canvas");
    sample.width = sample.height = 48;
    const ctx = sample.getContext("2d");
    if (!ctx) return;
    let pixels;
    try {
      ctx.drawImage(image, 0, 0, sample.width, sample.height);
      pixels = ctx.getImageData(0, 0, sample.width, sample.height).data;
    } catch {
      // An unreadable external image still gets the basic grayscale filter.
      return;
    }

    let sum = 0, squares = 0, weight = 0, peak = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const gray = .2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2];
      const alpha = pixels[i + 3] / 255;
      sum += gray * alpha;
      squares += gray * gray * alpha;
      weight += alpha;
      if (alpha > .5) peak = Math.max(peak, gray);
    }
    if (!weight) return;
    const mean = sum / weight;
    const spread = Math.sqrt(Math.max(0, squares / weight - mean * mean));
    const limit = (n, low, high) => Math.max(low, Math.min(n, high));

    // Aim for moderate contrast, easing off in dark scenes to open up shadows.
    const baseContrast = limit(1 + (50 - spread) * .011, .82, 1.4);
    const dark = limit((125 - mean) / 70, 0, 1);
    const contrast = baseContrast + (.74 - baseContrast) * dark;
    // CSS contrast pivots at 50% gray. Retain some of each scene's original light.
    const adjustedMean = 127.5 + (mean - 127.5) * contrast;
    const target = 130 + (mean - 130) * .3;
    // Protect highlights when brightening darker images.
    const white = 127.5 + (peak - 127.5) * contrast;
    const maxBrightness = limit(255 / white, 1, 1.15);
    const brightness = limit(target / adjustedMean, .84, maxBrightness);
    media.style.setProperty("--cover-contrast", contrast.toFixed(3));
    media.style.setProperty("--cover-brightness", brightness.toFixed(3));
  }

  function createProjectCard(project, index) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "project-card";
    card.dataset.project = project.id;
    card.dataset.category = project.category || "未分类";
    card.dataset.layout = String((index % 4) + 1);
    card.setAttribute("aria-label", document.documentElement.lang === "en" ? `View project: ${project.title}` : `查看项目：${project.title}`);

    const media = buildMedia(project, "project-card__media");
    media.setAttribute("aria-hidden", "true");

    // Keep mobile covers on whole grid rows while preserving each image’s proportions.
    const cover=media.querySelector("img");
    if(cover){
      const sizeCover=()=>{
        if(!cover.naturalWidth)return;
        const grid=$("#projectGrid"),x=grid48.pitch(grid.clientWidth).x;
        const ratio=Math.min(1.38,Math.max(.65,cover.naturalHeight/cover.naturalWidth));
        const rows=Math.round(grid.clientWidth*ratio/x);
        media.style.setProperty("--mobile-photo",(x*rows)+"px");
      };
      cover.addEventListener("load", () => balanceCover(cover, media));
      cover.addEventListener("load",sizeCover);
      window.addEventListener("resize",sizeCover,{passive:true});
      if(cover.complete)sizeCover();
    }
    const overlay = document.createElement("div");
    overlay.className = "project-card__overlay";

    const number = document.createElement("span");
    number.className = "project-card__number";
    number.textContent = project.number || String(index + 1).padStart(2, "0");
    overlay.append(number);
    const meta = document.createElement("div");
    meta.className = "project-card__meta";
    const title = document.createElement("h3");
    title.className = "project-card__title";
    title.textContent = project.title;
    const tags = document.createElement("span");
    tags.className = "project-card__tags";
    tags.textContent = (project.tags || []).join(" / ");
    meta.append(title,tags);

    media.appendChild(overlay);
    card.append(media, meta);
    card.addEventListener("click", () => openProject(project));
    return card;
  }

  function renderWorksHeader() {
    setText("#workLabel", data.works?.label || "SELECTED WORKS");
    setText("#workTitle", data.works?.title || "精选作品");
  }

  function renderProjects() {
    const grid = $("#projectGrid");
    const filters = $("#projectFilters");
    if (!grid || !filters) return;
    const projects = Array.isArray(data.projects) ? data.projects : [];

    if (!projects.length) {
      const empty = document.createElement("p");
      empty.textContent = "还没有项目。请在 content.js 的 projects 数组中添加作品。";
      grid.appendChild(empty);
      return;
    }

    const filterLabels = data.filters?.labels || {};
    const configuredFilters = Array.isArray(data.filters?.items) && data.filters.items.length
      ? data.filters.items.map((item) => ({ key: item.key, label: item.label || filterLabels[item.key] || item.key, style: item.style || {} }))
      : [...new Set(projects.map((project) => project.category || "未分类"))].map((category) => ({ key: category, label: filterLabels[category] || category, style: {} }));
    if (!configuredFilters.some((item) => item.key === activeCategory)) {
      activeCategory = configuredFilters[0]?.key || null;
    }
    const categories = [...configuredFilters];

    function applyCategoryVisibility() {
      $$(".project-card", grid).forEach((card) => {
        card.hidden = !activeCategory || card.dataset.category !== activeCategory;
      });
    }

    const filterDefaults = data.filters?.defaults || {};
    const filterStyles = data.filters?.styles || {};
    categories.forEach(({ key, label, style }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "filter-button";
      button.dataset.category = key;
      button.textContent = label;
      button.style.whiteSpace = "pre-wrap";
      const buttonStyle = { ...filterDefaults, ...(filterStyles[key] || {}), ...style };
      if (buttonStyle.background) button.style.setProperty("--filter-bg", buttonStyle.background);
      if (buttonStyle.text) button.style.setProperty("--filter-text", buttonStyle.text);
      if (buttonStyle.hoverBackground) button.style.setProperty("--filter-hover-bg", buttonStyle.hoverBackground);
      if (buttonStyle.hoverText) button.style.setProperty("--filter-hover-text", buttonStyle.hoverText);
      if (buttonStyle.activeBackground) button.style.setProperty("--filter-active-bg", buttonStyle.activeBackground);
      if (buttonStyle.activeText) button.style.setProperty("--filter-active-text", buttonStyle.activeText);
      if (Number.isFinite(Number(buttonStyle.radius))) button.style.setProperty("--filter-radius", Number(buttonStyle.radius) + "px");
      button.setAttribute("aria-pressed", String(key === activeCategory));
      button.addEventListener("click", () => {
        activeCategory = key;
        $$(".filter-button", filters).forEach((item) => item.setAttribute("aria-pressed", String(item.dataset.category === key)));
        applyCategoryVisibility();
      });
      filters.appendChild(button);
    });

    const tagOrder = new Map(configuredFilters.map((item, index) => [item.key, index]));
    const sourceOrder = new Map(projects.map((project, index) => [project, index]));
    const orderedProjects = [...projects].sort((a, b) => {
      const aTag = tagOrder.get(a.category || "未分类") ?? Number.MAX_SAFE_INTEGER;
      const bTag = tagOrder.get(b.category || "未分类") ?? Number.MAX_SAFE_INTEGER;
      if (aTag !== bTag) return aTag - bTag;
      return (sourceOrder.get(a) ?? 0) - (sourceOrder.get(b) ?? 0);
    });
    const manualProjects = orderedProjects.filter((project) => hasManualLayout(project));
    if (!manualProjects.length) {
      projects.forEach((project, index) => grid.appendChild(createProjectCard(project, index)));
      applyCategoryVisibility();
      return;
    }
    // 每个标签独立排版，新增卡片只跟随同一标签下的作品。
    const cursors = new Map();
    for (const { category, layout } of manualProjects) {
      const row = Math.max(cursors.get(category)?.row || 1, layout.row + layout.rowSpan);
      cursors.set(category, { row, col: 1 });
    }
    const nextFallbackLayout = (category) => {
      let { row: fallbackRow, col: fallbackCol } = cursors.get(category) || { row: 1, col: 1 };
      if (fallbackCol + 11 > 24) { fallbackCol = 1; fallbackRow += 8; }
      const layout = { col: fallbackCol, row: fallbackRow, colSpan: 12, rowSpan: 8 };
      cursors.set(category, { row: fallbackRow, col: fallbackCol + 12 });
      return layout;
    };
    grid.classList.add("work-grid--manual");
    const syncManualGrid = () => {
      const {x,y}=grid48.pitch(grid.clientWidth);
      const step=narrow.matches?x:y;
      const root=document.documentElement.style;
      root.setProperty("--gx",x+"px");
      root.setProperty("--gy",step+"px");
      root.setProperty("--screen",Math.max(1,Math.round(innerHeight/step))*step+"px");
      const rowHeight = y-8;
      grid.style.setProperty("--manual-row-height", rowHeight + "px");
    };
    syncManualGrid();
    window.addEventListener("resize", syncManualGrid, { passive: true });
    new ResizeObserver(syncManualGrid).observe(grid);
    orderedProjects.forEach((project, index) => {
      const card = createProjectCard(project, index);
      const positioned = hasManualLayout(project) ? project : {...project,layout:nextFallbackLayout(project.category)};
      const layout = grid48.get(positioned,visualStyles());
      card.style.gridColumn = layout.col + " / span " + layout.colSpan;
      card.style.gridRow = layout.row + " / span " + layout.rowSpan;
      const cardMedia = card.querySelector(".project-card__media");
      if (cardMedia) cardMedia.style.aspectRatio = "auto";
      grid.appendChild(card);
    });
    applyCategoryVisibility();
  }

  function renderAbout() {
    setText("#aboutLabel", data.about?.label || "ABOUT / APPROACH");
    setText("#aboutTitleLead", data.about?.titleLead || "我做的不只是");
    setText("#aboutTitleAccent", data.about?.titleAccent || "“看起来不错”。");
    setText("#aboutApproachLabel", data.about?.approachLabel || "工作方式");
    setText("#aboutSkillsLabel", data.about?.skillsLabel || "能力范围");
    setText("#aboutLead", data.about?.lead?.trimStart());
    setText("#aboutApproach", data.about?.approach);

    const skillList = $("#skillList");
    (data.about?.skills || []).forEach((skill) => {
      const li = document.createElement("li");
      li.style.whiteSpace = "pre-wrap";
      li.textContent = skill;
      skillList?.appendChild(li);
    });

  }

  function renderSocials() {
    const container = $("#socialLinks");
    (data.socials || []).forEach((social) => {
      const link = document.createElement("a");
      link.textContent = social.label;
      setHref(link, social.url);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      container?.appendChild(link);
    });
  }
  function openProject(project) {
    const dialog = $("#projectDialog");
    const dialogMedia = $("#dialogMedia");
    if (!dialog || !dialogMedia || typeof dialog.showModal !== "function") return;

    lastFocusedElement = document.activeElement;
    dialog.dataset.project = project.id;
    setText("#dialogTitle", project.title);
    styleDialog(project.id);
    setText("#dialogSummary", project.summary);

    const builtMedia = buildMedia(project, "dialog-media");
    dialogMedia.replaceChildren(...builtMedia.childNodes);
    dialogMedia.className = builtMedia.className;
    dialogMedia.style.cssText = builtMedia.style.cssText;
    dialogMedia.dataset.coverStyle = builtMedia.dataset.coverStyle;

    const dialogGallery = $("#dialogGallery");
    if (dialogGallery) {
      dialogGallery.replaceChildren();
      const projectGallery = window.portfolioMedia?.gallery?.[project.id] || {};
      const galleryRecords = Object.keys(projectGallery)
        .sort((a, b) => Number(a) - Number(b))
        .map((key) => projectGallery[key])
        .filter((record) => record?.image);
      galleryRecords.forEach((record) => {
        const figure = document.createElement("figure");
        figure.className = "dialog-gallery__item";
        const image = document.createElement("img");
        image.loading = "lazy";
        image.alt = record.alt || project.title || "项目详情图片";
        image.src = record.image;
        image.decoding = "async";
        figure.appendChild(image);
        dialogGallery.appendChild(figure);
      });
      dialogGallery.hidden = galleryRecords.length === 0;
    }
    const dialogCard = dialog.querySelector(".dialog-card");
    if (dialogCard) dialogCard.scrollTop = 0;
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function bindResumeDialog() {
    const dialog = $("#resumeDialog");
    const trigger = $("#resumeTrigger");
    if (studio?.editing || !dialog || !trigger || typeof dialog.showModal !== "function") return;
    trigger.addEventListener("click", () => dialog.showModal());
    $$("[data-close-resume]", dialog).forEach((element) => element.addEventListener("click", () => dialog.close()));
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); dialog.close(); });
  }

  function bindDialog() {
    const dialog = $("#projectDialog");
    if (!dialog) return;

    $$("[data-close-dialog]", dialog).forEach((element) => element.addEventListener("click", () => dialog.close()));
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      dialog.close();
    });
    dialog.addEventListener("close", () => {
      if (lastFocusedElement instanceof HTMLElement) lastFocusedElement.focus();
    });
  }

  function initReveal() {
    const elements = $$(".reveal, .work-grid .project-card");
    if (!elements.length) return;

    if (!("IntersectionObserver" in window) || document.documentElement.dataset.motion === "off") {
      elements.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    const observedOnce = new WeakSet();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observedOnce.add(entry.target);
        } else if (observedOnce.has(entry.target)) {
          entry.target.classList.remove("is-visible");
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });

    elements.forEach((element) => observer.observe(element));
  }

  function bindMobileCoverFocus() {
    const grid = $("#projectGrid");
    if (!grid) return;
    const covers = $$(".project-card__media", grid);
    const viewport = window.visualViewport;
    let current = null, frame = 0;

    function update() {
      frame = 0;
      let next = null;
      if (narrow.matches) {
        const viewHeight = viewport?.height || innerHeight;
        const center = (viewport?.offsetTop || 0) + viewHeight / 2;
        // In the caption gap, favor the nearer image edge. Ignore distant covers.
        let nearest = viewHeight * .09;
        for (const cover of covers) {
          if (cover.parentElement.hidden) continue;
          const { top, bottom, height } = cover.getBoundingClientRect();
          if (!height) continue;
          const distance = Math.max(top - center, center - bottom, 0);
          if (distance < nearest) {
            nearest = distance;
            next = cover;
            if (!distance) break;
          }
        }
      }
      if (current === next) return;
      current?.classList.remove("is-centered");
      next?.classList.add("is-centered");
      current = next;
    }

    function schedule() {
      if (!frame && (narrow.matches || current)) frame = requestAnimationFrame(update);
    }

    // Lazy image sizing and category switches can move covers without a scroll.
    const observer = new ResizeObserver(schedule);
    observer.observe(grid);
    covers.forEach(cover => observer.observe(cover));
    grid.addEventListener("transitionend", event => {
      if (event.propertyName === "transform" && event.target.matches(".project-card")) schedule();
    });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule, { passive: true });
    narrow.addEventListener("change", schedule);
    schedule();
  }

  function bindScrollState() {
    const update=()=>document.body.classList.toggle("is-scrolled",window.scrollY>16);
    update();
    window.addEventListener("scroll",update,{passive:true});
  }

  // Use a mask only for the glyphs and stroke. The compositor samples the actual
  // blurred backdrop pixel-by-pixel, including while scrolling or changing slides.
  // Complete, pre-rendered wordmark and banner artwork from the Windows design.
  // Never display a stale label after the original text or typography is edited.
  const artwork = new Image();
  const artFile = "assets/uploads/portfolio-labels-18060ad800.png";
  const labels = [
    ["RS\nTA","K/900/n/192",12,12,89,95,48,11,1.577],
    ["作品","Y/300/n/20",125,12,120,80,48,11,2.06],
    ["关于","Y/300/n/20",269,12,120,80,48,11,2.06],
    ["联系","Y/300/n/20",413,12,120,80,48,11,2.06],
    ["预计2027年5月毕业","Y/300/n/32",557,12,460,80,48,11,9.15],
    ["EN","Y/300/n/30",1041,12,88,56,48,11,1.396],
    ["代表作 / 2021 to --","Y/300/n/25",12,131,446,68,48,11,8.843],
    ["01 / 05","Y/300/n/60",482,131,189,71,48,11,3.521],
    ["Mersey Soul","Y/300/i/-40",695,131,531,112,96,22,5.024],
    ["滨水文化 · SubD · Grasshopper","Y/300/i/50",12,267,748,76,48,11,15.156],
    ["01","Y/300/n/0",784,267,68,80,48,11,0.941],
    ["02","Y/300/n/0",876,267,76,80,48,11,1.112],
    ["03","Y/300/n/0",976,267,76,80,48,11,1.112],
    ["04","Y/300/n/0",1076,267,77,80,48,11,1.129],
    ["05","Y/300/n/0",1177,267,76,80,48,11,1.112],
    ["PART OF ME","Y/300/n/130",12,371,356,64,48,11,7.077],
    ["部分作品","Y/300/n/-55",392,371,407,110,96,22,3.725],
    ["方案","Y/300/n/30",823,371,121,80,48,11,2.09],
    ["模型","Y/300/n/30",968,371,121,80,48,11,2.09],
    ["创作","Y/300/n/30",1113,371,121,80,48,11,2.09],
    ["实习","Y/300/n/30",1258,371,121,80,48,11,2.09],
    ["ABOUT ME","Y/300/n/130",12,505,316,64,48,11,6.246],
    ["工作方式","Y/300/n/50",352,505,224,80,48,11,4.25],
    ["线下/远程/混合","Y/300/n/0",600,505,348,92,48,11,6.791],
    ["能力范围","Y/300/n/50",972,505,224,80,48,11,4.25],
    ["冉思达","Y/300/n/0",1220,505,166,80,48,11,3],
    ["02 / 05","Y/300/n/60",12,621,197,71,48,11,3.692],
    ["Urban Oxygen Bubble","Y/300/i/-40",233,621,932,112,96,22,9.202],
    ["可持续 · Gis · Grasshopper","Y/300/i/50",12,757,643,76,48,11,12.971],
    ["03 / 05","Y/300/n/60",679,757,197,71,48,11,3.692],
    ["The Hearth","Y/300/i/-40",900,757,494,112,96,22,4.644],
    ["在地 · Gis · Low-tech","Y/300/i/50",12,893,510,76,48,11,10.21],
    ["04 / 05","Y/300/n/60",546,893,198,71,48,11,3.709],
    ["L8 5TS Co-Housing","Y/300/i/-40",12,993,818,112,96,22,8.013],
    ["预制装配· 集合住宅","Y/300/i/50",854,993,456,76,48,11,9.086],
    ["05 / 05","Y/300/n/60",12,1129,197,71,48,11,3.692],
    ["Unbaling","Y/300/i/-40",233,1129,402,112,96,22,3.683],
    ["可持续 · 回收材料 · 生物源材料","Y/300/i/50",659,1129,722,76,48,11,14.613],
    ["WORKS","Y/300/n/20",12,1265,195,80,48,11,3.614],
    ["ABOUT","Y/300/n/20",231,1265,188,80,48,11,3.461],
    ["CONTACT","Y/300/n/20",443,1265,247,80,48,11,4.707],
    ["Expected graduation: May 2027","Y/300/n/32",714,1265,753,80,48,11,15.257],
    ["中文","Y/300/n/30",12,1369,121,56,48,11,2.09],
    ["SELECTED WORKS / 2021 to --","Y/300/n/25",157,1369,718,68,48,11,14.511],
    ["Waterfront Cultural · SubD · Grasshopper","Y/300/i/50",12,1461,1005,76,48,11,20.515],
    ["SELECTED WORKS","Y/300/n/-55",12,1561,776,110,96,22,7.567],
    ["SCHEME","Y/300/n/30",812,1561,219,80,48,11,4.128],
    ["MODEL","Y/300/n/30",1055,1561,197,80,48,11,3.664],
    ["ART","Y/300/n/30",1276,1561,115,80,48,11,1.951],
    ["INTERNSHIP","Y/300/n/30",12,1695,304,80,48,11,5.9],
    ["WORK MODE","Y/300/n/50",340,1695,344,80,48,11,6.743],
    ["On-site / Remote / Hybrid","Y/300/n/0",708,1695,590,92,48,11,11.825],
    ["SKILL SET","Y/300/n/50",12,1811,249,80,48,11,4.766],
    ["Sida Ran","Y/300/n/0",285,1811,210,80,48,11,3.904],
    ["Sustainable · Gis · Grasshopper","Y/300/i/50",519,1811,762,76,48,11,15.466],
    ["Local · Gis · Low-tech","Y/300/i/50",12,1915,534,76,48,11,10.696],
    ["Prefabricated Module","Y/300/i/50",570,1915,537,76,48,11,10.768]
  ];
  function artKey(css) {
    const family = css.fontFamily.split(",")[0].replace(/["']/g,"");
    const face = family==="KaiTi"?"K":family==="Microsoft YaHei"?"Y":"";
    const tracking = Math.round((parseFloat(css.letterSpacing)||0)*1000/parseFloat(css.fontSize));
    return [face,css.fontWeight,css.fontStyle==="italic"?"i":"n",tracking].join("/");
  }
  function lettering(text,css,part){
    if (!artwork.naturalWidth || !narrow.matches || studio) return;
    let key=artKey(css);
    // The badge inherits tracking from its parent, which scales with viewport width.
    if(part?.id==="availability")key=key.replace(/\/\d+$/,"/32");
    return labels.find(row=>row[0]===text.trim() && row[1]===key);
  }
  function bindLettering(){
    if (studio || !(CSS.supports("mask-image","url(x)") || CSS.supports("-webkit-mask-image","url(x)"))) return;
    // Use one rendering method for every number when later slides have no artwork.
    const numbers=$$(".slide-indicator span");
    const numbered=numbers.every(el=>labels.some(row=>row[0]===el.textContent))?numbers:[];
    const targets=numbered.concat($$("#toplineLabel,#heroSlideTitle,#heroSlideMeta,#heroSlideIndex,#workLabel,#workTitle,#aboutLabel,#aboutApproachLabel,#aboutSkillsLabel,#aboutApproach,#projectFilters .filter-button,#footerName"));
    const range=document.createRange();
    function update(el){
      el.removeAttribute("data-lettering");
      const css=getComputedStyle(el), row=lettering(el.textContent,css);
      if(!row || !el.clientWidth)return;
      range.selectNodeContents(el);
      if(range.getClientRects().length!==1)return;
      const [,,x,y,w,h,em,pad,len]=row;
      const size=parseFloat(css.fontSize);
      if(len*size>el.clientWidth+2 && el.id!=="toplineLabel")return;
      const left=css.textAlign==="center"?"50%":css.textAlign==="right"?"100%":"0%";
      const offset=left==="50%"?w/2:left==="100%"?w-pad:pad;
      el.style.setProperty("--art-left","calc("+left+" - "+offset/em+"em)");
      el.style.setProperty("--art-top",el.matches(".filter-button")?"50%":parseFloat(css.lineHeight)/2+"px");
      el.style.setProperty("--art-w",w/em+"em");
      el.style.setProperty("--art-h",h/em+"em");
      el.style.setProperty("--art-mask",'url("'+artFile+'") '+(-x/em)+'em '+(-y/em)+'em / '+artwork.naturalWidth/em+'em '+artwork.naturalHeight/em+'em no-repeat');
      el.setAttribute("data-lettering","");
    }
    function refresh(){targets.forEach(update)}
    const observer=new MutationObserver(records=>records.forEach(r=>update(r.target)));
    for(const el of targets)observer.observe(el,{childList:true});
    function activate(){
      if(!narrow.matches){refresh();return}
      if(artwork.naturalWidth){refresh();return}
      artwork.onload=()=>{
        refresh();
        document.dispatchEvent(new Event("lettering-ready"));
      };
      artwork.crossOrigin="anonymous";
      artwork.src=artFile;
    }
    narrow.addEventListener("change",activate);
    window.addEventListener("resize",refresh,{passive:true});
    activate();
  }


  function bindNavInk(){
    if(!CSS.supports("backdrop-filter","invert(1)")&&!CSS.supports("-webkit-backdrop-filter","invert(1)"))return;
    if(!CSS.supports("mask-image","linear-gradient(black,black)")&&!CSS.supports("-webkit-mask-image","linear-gradient(black,black)"))return;
    const buttons=$$(".topbar .brand-mark,.topbar .nav-pill,.topbar .availability-pill");
    const cache=new WeakMap(),pad=2;
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    if(!ctx)return;
    function draw(el,force){
      const styles=visualStyles(),prefix=deviceKey();
      const {rule}=grid48.buttonRule(styles,prefix,"normal",el);
      const r=el.getBoundingClientRect();
      if(!rule.autoInk||rule.fillAlpha===100||!r.width||!r.height||!el.textContent.trim()){
        el.removeAttribute("data-auto-ink");
        el.style.removeProperty("--ink-mask");
        cache.delete(el);
        return;
      }
      const css=getComputedStyle(el),radius=parseFloat(css.borderTopLeftRadius);
      const scale=Math.min(4,Math.max(2,Math.ceil(devicePixelRatio)));
      const width=r.width+2*pad,height=r.height+2*pad;
      const pictures=[];
      const runs=[],walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
      const range=document.createRange();
      while(walker.nextNode()){
        const node=walker.currentNode,part=node.parentElement;
        if(!node.length||!node.data.trim())continue;
        const font=getComputedStyle(part);
        const picture=lettering(node.data,font,part);
        if(picture){
          range.selectNodeContents(node);
          const rect=range.getBoundingClientRect();
          const centered=part===el;
          pictures.push([picture,parseFloat(font.fontSize),centered?r.width/2:rect.left-r.left+rect.width/2,centered?r.height/2:rect.top-r.top+rect.height/2]);
          continue;
        }
        const face=[font.fontStyle,font.fontWeight,font.fontSize,font.fontFamily].join(" ");
        const spacing=font.letterSpacing==="normal"?"0px":font.letterSpacing;
        // The arrow moves on hover. Keep the mask at its resting position.
        const shift=part.matches(".icon-swap")&&font.transform!=="none"?new DOMMatrixReadOnly(font.transform):null;
        const add=(text,rect)=>runs.push([text,face,spacing,rect.left-r.left-(shift?.e||0),
          rect.top-r.top+rect.height/2-(shift?.f||0),rect.width]);
        range.selectNodeContents(node);
        if(range.getClientRects().length===1)add(node.data,range.getBoundingClientRect());
        else{
          // Use the actual line positions when an edited label wraps.
          let index=0;
          for(const glyph of node.data){
            range.setStart(node,index);index+=glyph.length;range.setEnd(node,index);
            if(glyph.trim())add(glyph,range.getBoundingClientRect());
          }
        }
      }
      // The wordmark has no separate hover treatment unless the editor sets one.
      const continuous=el.dataset.ui==="brand"&&!Object.keys(grid48.buttonRule(styles,prefix,"hover",el).source).length;
      const key=JSON.stringify([width,height,scale,radius,rule.strokeAlpha,rule.strokeWidth,continuous,runs,pictures]);
      if(!force&&key===cache.get(el))return;
      canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale);
      ctx.scale(canvas.width/width,canvas.height/height);
      ctx.translate(pad,pad);
      const w=Math.min(rule.strokeWidth,r.width/2,r.height/2);
      if(w&&rule.strokeAlpha){
        ctx.lineWidth=w;
        ctx.globalAlpha=rule.strokeAlpha/100;
        ctx.beginPath();
        const box=[w/2,w/2,r.width-w,r.height-w];
        if(ctx.roundRect)ctx.roundRect(...box,Math.max(0,radius-w/2));
        else ctx.rect(...box);
        ctx.stroke();ctx.globalAlpha=1;
      }
      for(const [[,,sx,sy,sw,sh,em],size,x,y] of pictures){
        const w=sw*size/em,h=sh*size/em;
        ctx.imageSmoothingQuality="high";
        ctx.drawImage(artwork,sx,sy,sw,sh,x-w/2,y-h/2,w,h);
      }
      for(const [text,face,spacing,x,mid,length] of runs){
        ctx.font=face;ctx.letterSpacing=spacing;
        const metrics=ctx.measureText(text);
        const baseline=(metrics.fontBoundingBoxAscent-metrics.fontBoundingBoxDescent)/2;
        ctx.save();ctx.translate(x,mid);
        if(metrics.width&&length)ctx.scale(length/metrics.width,1);
        ctx.fillText(text,0,Number.isFinite(baseline)?baseline:0);
        ctx.restore();
      }
      el.style.setProperty("--ink-mask","url("+canvas.toDataURL()+")");
      el.setAttribute("data-auto-ink",continuous?"continuous":"");
      cache.set(el,key);
    }
    let pending=0;
    function schedule(){
      if(!pending)pending=requestAnimationFrame(()=>{
        pending=0;
        for(const el of buttons)draw(el,false);
      });
    }
    const size=new ResizeObserver(schedule),text=new MutationObserver(schedule);
    for(const el of buttons){
      size.observe(el);
      text.observe(el,{childList:true,subtree:true,characterData:true});
    }
    window.addEventListener("resize",schedule,{passive:true});
    document.addEventListener("studio-position",schedule);
    document.addEventListener("lettering-ready",schedule);
    document.fonts.ready.then(()=>buttons.forEach(el=>draw(el,true)));
    schedule();
  }

  function bindLiveReload() {
    if (!["127.0.0.1", "localhost"].includes(location.hostname)) return;
    let pending = false;
    const reload = () => {
      if (pending) return;
      pending = true;
      window.location.reload();
    };
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel("portfolio-content-updates");
      channel.addEventListener("message", (event) => {
        if (event.data?.type === "content-saved") reload();
      });
    }
    window.addEventListener("storage", (event) => {
      if (event.key === "portfolio-content-version") reload();
    });
    if (location.protocol === "http:" || location.protocol === "https:") {
      let lastVersion = null;
      let checking = false;
      const checkVersion = async () => {
        if (checking || document.hidden) return;
        checking = true;
        try {
          const response = await fetch("/api/version", { cache: "no-store" });
          if (!response.ok) return;
          const result = await response.json();
          if (lastVersion && result.version !== lastVersion) reload();
          lastVersion = result.version;
        } catch (error) {
          // 本地服务暂时不可用时忽略，稍后继续检查。
        } finally {
          checking = false;
        }
      };
      checkVersion();
      window.setInterval(checkVersion, 10000);
      document.addEventListener("visibilitychange", checkVersion);
    }
  }

  function initLanguageToggle() {
    const button = $("#languageToggle");
    if (!button) return;
    const language = getPortfolioLanguage();
    button.textContent = language === "en" ? "中文" : "EN";
    if(studio)button.title = studio.editing ? "单击选中，拖动移动，双击切换中英文" : "双击切换中英文";
    button.addEventListener(studio ? "dblclick" : "click", () => setPortfolioLanguage(language === "en" ? "zh" : "en"));
  }

  // Apply only the typographic properties explicitly overridden in the editor.
  const properties = ["fontFamily", "fontSize", "fontStyle", "fontWeight", "letterSpacing", "color", "lineHeight", "textAlign"];
  const base = new WeakMap();
  // Keep pre-existing shared styles as a baseline. New edits belong to one viewport.
  const narrow = window.matchMedia("(max-width: 760px)");
  const deviceKey = () => narrow.matches ? "phone:" : "pc:";
  const visualStyles = () => studio?.styles() || window.contentOverrides?.visualStyles || legacyStyles;
  const geometry = new WeakMap();
  function applyFrame(el, key, card = false) {
    const rule = visualStyles()[deviceKey() + "box:" + grid48.frameKey(key)];
    if (!rule && !geometry.has(el)) return;
    const fields = ["translate", "width", "display", "minWidth", "maxWidth", "flexShrink", "position", "left", "top", "zIndex"];
    const button=el.hasAttribute("data-ui");
    if(button)fields.push("height","minHeight","paddingBlock","flexBasis","flexGrow","alignSelf","alignItems","justifyContent");
    if (!geometry.has(el)) geometry.set(el, {
      original: Object.fromEntries(fields.map(p=>[p,el.style[p]])),
      height: card ? el.querySelector(".project-card__media").style.height : null
    });
    const {original, height} = geometry.get(el);
    Object.assign(el.style,original);
    if(button){
      if(rule?.heroEdge&&el.closest(".topbar"))el.dataset.heroEdge=rule.heroEdge;
      else delete el.dataset.heroEdge;
    }
    if (card) el.querySelector(".project-card__media").style.height = height;
    if (!rule) return;
    const unit = narrow.matches ? 390 : 1440;
    const length = v => Math.max(-5000, Math.min(5000, Number(v)||0)) * 100 / unit + "vw";
    const inline = getComputedStyle(el).display === "inline";
    if (Number(rule.w)>0) {
      if (inline) el.style.display="inline-block";
      if(button){
        el.style.minWidth="min-content";
        el.style.flexBasis="auto";
        el.style.flexGrow="0";
      }
      el.style.width=length(rule.w);
      el.style.maxWidth="none";
      el.style.flexShrink="0";
    }
    if (button && Number(rule.h)>0) {
      // Preserve the text metrics even when the frame is shorter than the theme default.
      el.style.paddingBlock="0px";
      el.style.height="auto";
      el.style.alignSelf="flex-start";
      el.style.minHeight=length(rule.h);
      if(el.dataset.ui==="social"||el.dataset.ui==="back"){
        el.style.display="flex";
        el.style.alignItems="center";
        el.style.justifyContent="center";
      }
    }
    if(Number(rule.x)||Number(rule.y)) {
      if (inline && !Number(rule.w)) {
        el.style.position="relative";
        el.style.left=length(rule.x);
        el.style.top=length(rule.y);
      } else {
        // Keep a manually shifted address clear of the arrow when the panel narrows.
        const x=key==="contactEmail" && +rule.x>0 && $("#contact").hasAttribute("data-width") ?
          "min("+length(rule.x)+", max(0px, 100cqw - 100% - 1.5em))" : length(rule.x);
        el.style.translate="calc(var(--align-x, 0px) + "+x+") calc(var(--align-y, 0px) + "+length(rule.y)+")";
      }
    }
    if (card && Number(rule.h)>0) el.querySelector(".project-card__media").style.height=length(rule.h);
  }
  function mark(element, section, role, key) {
    if (!element) return;
    const styles = visualStyles();
    if (studio && !element.hasAttribute("data-measure")) Object.assign(element.dataset, { section, role, key });
    const prefix = deviceKey();
    const {rule}=grid48.textRules(styles,prefix,section,role,key);
    // Keep the editable text separate from its dot and background, but move the whole badge.
    applyFrame(element.id==="availability" ? element.parentElement : element, key);
    if (!base.has(element) && !Object.keys(rule).length) return;
    if (!base.has(element)) base.set(element, Object.fromEntries(properties.map(p => [p, element.style[p]])));
    for (const p of properties) {
      element.style[p] = base.get(element)[p];
      if (typeof rule[p] === "string" && !/[;{}<>]/.test(rule[p]) && CSS.supports(p.replace(/[A-Z]/g,c=>"-"+c.toLowerCase()), rule[p])) {
        element.style[p] = rule[p];
      }
    }
  }
  function readLegacyStyles() {
    const store = window.contentOverrides?.enText?.static || {};
    try {
      return JSON.parse(Object.keys(store).filter(k => /^__studio_\d+$/.test(k)).sort().map(k => store[k]).join("") || "{}");
    } catch { return {}; }
  }
  const legacyStyles = readLegacyStyles();
  function styleSlide(id) {
    mark($("#heroSlideTitle"), "top", "slideTitle", "slide/" + id + "/title");
    mark($("#heroSlideMeta"), "top", "slideMeta", "slide/" + id + "/meta");
  }
  function styleDialog(id) {
    mark($("#dialogTitle"), "detail", "detailTitle", "detail/" + id + "/title");
    mark($("#dialogSummary"), "detail", "detailBody", "detail/" + id + "/summary");
  }
  function styleHero() {
    const hero = $("#top"), styles = visualStyles(), prefix = deviceKey() + "box:";
    const size = styles[prefix + "heroFrame"] || {};
    const limits = grid48.heroLimits(narrow.matches);
    const clamp = (n,[min,max]) => Math.min(max,Math.max(min,Number.isFinite(+n)?+n:min));
    const side = size.w ? (1-clamp(size.w,limits.w)/limits.w[1])*50 + "%" : "";
    hero.style.setProperty("--hero-side",side);
    hero.style.setProperty("--hero-x",size.x ? clamp(size.x,limits.x)*100/limits.w[1]+"vw" : "");
    hero.style.setProperty("--hero-y",size.y ? clamp(size.y,limits.y)+"px" : "");
    hero.style.setProperty("--hero-height",size.h ? clamp(size.h,limits.h)+"px" : "");
    hero.toggleAttribute("data-sized",Boolean(size.h));
    hero.toggleAttribute("data-narrow",Boolean(size.w && +size.w < limits.w[1]*.85));
    $$("#heroSlides .hero-slide").forEach((el,i)=>{
      const image = el.querySelector("img");
      if (!image) return;
      const value = styles[prefix+"slide/"+data.heroSlides[i].id+"/image"]?.w;
      const fit = value === "contain";
      el.classList.toggle("hero-slide--fit",fit);
      image.style.scale = value && !fit ? String(clamp(value,limits.zoom)/100) : "";
    });
  }

  function styleSiteType() {
    const styles=visualStyles(),prefix=deviceKey();
    const site=grid48.siteType(window.portfolioAppearance,styles,prefix);
    const sections={nav:".topbar",top:"#top",work:"#work",about:"#about",contact:"#contact,.site-footer",detail:"dialog"};
    function apply(el,rule) {
      for(const prop of ["fontFamily","fontWeight"]){
        const value=rule[prop];
        el.style[prop]=typeof value==="string" && !/[;{}<>]/.test(value) && CSS.supports(prop==="fontFamily"?"font-family":"font-weight",value) ? value : "";
      }
    }
    apply(document.body,site);
    for(const [name,selector] of Object.entries(sections)){
      const {rule}=grid48.textRules(styles,prefix,name);
      for(const el of document.querySelectorAll(selector))apply(el,rule);
    }
  }
  function registerButtons() {
    function add(el,role,key){
      if(el)Object.assign(el.dataset,{ui:role,uiKey:key});
    }
    add($("#brandMark"),"brand","brandMark");
    $$(".nav-pill").forEach(el=>add(el,"nav",el.querySelector("[id]").id));
    add($("#availability")?.parentElement,"status","availability");
    add($("#languageToggle"),"language","languageToggle");
    $$(".filter-button").forEach(el=>add(el,"filter","filter/"+el.dataset.category));
    add($("#resumeTrigger"),"resume","resumeTrigger");
    $$("#socialLinks a").forEach((el,i)=>add(el,"social","social/"+i));
    $$(".slide-indicator").forEach((el,i)=>add(el,"pager","pager/"+data.heroSlides[i].id));
    add($("#contactLink"),"mail","contactEmail");
    add($(".site-footer a"),"back","backToTop");
    add($("#projectDialog .dialog-close"),"close","close/project");
    add($("#resumeDialog .dialog-close"),"close","close/resume");
  }
  function paintButtons() {
    const styles=visualStyles(),prefix=deviceKey();
    for(const el of $$("[data-ui]")){
      const enabled=["normal","hover"].some(state=>
        Object.values(grid48.buttonIds(prefix,state,el)).some(id=>styles[id]));
      el.toggleAttribute("data-painted",enabled);
      if(!enabled){
        el.removeAttribute("data-hover-ink");
        el.style.removeProperty("--ui-hover-ink");
        continue;
      }
      // Supply both states when either is customized, so hover never leaks into rest.
      for(const state of ["normal","hover"]){
        const {rule,source}=grid48.buttonRule(styles,prefix,state,el);
        const name="--ui-"+state+"-";
        if(state==="hover"){
          el.toggleAttribute("data-hover-ink",!!source.ink);
          el.style.setProperty("--ui-hover-ink",source.ink?rule.ink:"");
        }
        el.style.setProperty(name+"fill",grid48.buttonInk(rule.fill,rule.fillAlpha));
        el.style.setProperty(name+"stroke",grid48.buttonInk(rule.stroke,rule.strokeAlpha));
        el.style.setProperty(name+"width",rule.strokeWidth+"px");
      }
    }
  }
  function stylePage() {
    styleSiteType();
    styleHero();
    styleContact();
    // The narrow desktop layout uses wider filter buttons. Preserve a manually
    // left-aligned row when its original right-aligned anchors shift left.
    const filters=document.querySelectorAll(".filter-button");
    const activeStyles=visualStyles();
    $("#work").toggleAttribute("data-left-filters", filters.length>0 &&
      Array.from(filters).every(el=>Number(activeStyles["pc:box:filter/"+el.dataset.category]?.x)<-720));
    // Keep the two labels on a single row anchored to the actual image edges.
    const gap=visualStyles()[deviceKey()+"box:cardCaption"]?.y;
    $("#projectGrid").style.setProperty("--caption-gap",gap!=null && Number.isFinite(+gap)
      ? Math.max(0,Math.min(120,+gap))+"px" : "");
    const groups = {
      nav: { navLink: "navWorkLabel navAboutLabel navContactLabel", status: "availability", brand: "brandMark" },
      top: { topLine: "toplineLabel yearLabel heroLocation", heroHeading: "showcaseLead showcaseAccent", heroIntro: "heroRole siteIntro" },
      work: { sectionTitle: "workTitle", caption: "workLabel" },
      about: { sectionTitle: "aboutTitleLead aboutTitleAccent", caption: "aboutLabel", intro: "aboutLead", subheading: "aboutApproachLabel aboutSkillsLabel", body: "aboutApproach" },
      contact: { caption: "contactLabel", contactBody: "contactText", mail: "contactEmail", footer: "footerName" }
    };
    for (const [section, roles] of Object.entries(groups)) {
      for (const [role, ids] of Object.entries(roles)) ids.split(" ").forEach(id => mark($("#" + id), section, role, id));
    }
    $$(".project-card").forEach(card => {
      applyFrame(card,"card/"+card.dataset.project,true);
      const prefix = "project/" + card.dataset.project + "/";
      mark($(".project-card__title", card), "work", "projectTitle", prefix + "title");
      mark($(".project-card__tags", card), "work", "projectTags", prefix + "tags");
      mark($(".project-card__number", card), "work", "projectNumber", prefix + "number");
    });
    $$(".filter-button").forEach(el => mark(el, "work", "filter", "filter/" + el.dataset.category));
    $$("#skillList li").forEach((el,i) => mark(el,"about","skill","skill/" + i));
    $$("#socialLinks a").forEach((el,i) => {
      const brand = el.hostname.match(/(?:^|\.)(xiaohongshu|instagram|linkedin)\.com$/i)?.[1];
      if (brand) el.dataset.social = brand;
      else delete el.dataset.social;
      mark(el,"contact","social","social/" + i);
    });
    for (const [selector, section, key] of [
      ["#heroSlideIndex","top","slideIndex"],["#languageToggle","nav","languageButton"],
      ["#resumeTrigger","about","resumeButton"],["#currentYear","contact","copyrightYear"],
      [".site-footer a","contact","backToTop"]
    ]) mark($(selector), section, key, "ui/"+key);
    for(const link of document.querySelectorAll(".nav-pill")){
      const name=link.querySelector("[id]")?.id;
      if(name)mark(link,"nav","navButton","ui/button/"+name);
    }
    document.querySelectorAll(".slide-indicator").forEach((el,i)=>{
      mark(el,"top","pager","ui/pager/"+data.heroSlides[i].id);
    });
    for(const measure of document.querySelectorAll(".showcase-caption [data-measure]")){
      const key=measure.dataset.measure;
      mark(measure,"top",key.endsWith("/title")?"slideTitle":"slideMeta",key);
    }
    paintButtons();
    styleSlide($("#heroSlideTitle").dataset.slide);
    if ($("#projectDialog").open) styleDialog($("#projectDialog").dataset.project);
  }

  // Round baseline positions in document space. offsetLeft/Top ignore reveal
  // transitions and manual translations, so edits stay relative to this grid.
  function alignPage() {
    const grid = $("#projectGrid");
    const anchors = [
      ".brand-mark",".nav-pill",".topbar-tools > *",
      "#toplineLabel","#yearLabel","#heroLocation","#heroRole","#showcaseLead","#showcaseAccent","#siteIntro",
      "#heroSlideIndex","#heroSlideTitle","#heroSlideMeta",".slide-indicator",
      "#workLabel","#workTitle",".filter-button",
      "#aboutLabel","#aboutTitleLead","#aboutTitleAccent","#aboutLead","#aboutApproachLabel","#aboutApproach",
      "#aboutSkillsLabel","#skillList li","#resumeTrigger","#contactLabel","#contactText",".contact-mail",
      "#socialLinks a",".site-footer p",".site-footer a"
    ].join(",");
    // Measure the layout before editor offsets and entrance animations are applied.
    function point(el){
      const rect=el.getBoundingClientRect(),css=getComputedStyle(el);
      const [dx,dy]=css.translate.split(" ").map(parseFloat);
      let y=rect.top-(dy||0);
      const animated=el.closest(".reveal,.project-card");
      if(animated){
        const matrix=getComputedStyle(animated).transform;
        if(matrix!=="none")y-=new DOMMatrixReadOnly(matrix).m42;
      }
      return {x:rect.left-(dx||0),y};
    }
    function sync(){
      const {x,y}=grid48.pitch(grid.clientWidth),dy=narrow.matches?x:y;
      const origin=point(grid);
      // Round the badge's intrinsic width up to full columns, with the same gutter as the links.
      const label=$("#availability"),badge=label.parentElement,css=getComputedStyle(badge);
      const needed=label.getBoundingClientRect().width+badge.firstElementChild.offsetWidth+
        parseFloat(css.columnGap)+parseFloat(css.paddingLeft)+parseFloat(css.paddingRight);
      const badgeWidth=Math.ceil((needed+8)/x)*x-8+"px";
      if(badge.style.getPropertyValue("--badge-width")!==badgeWidth)badge.style.setProperty("--badge-width",badgeWidth);
      const shift=(v,step)=>Math.round(v/step)*step-v;
      const hero=$("#heroSlides").getBoundingClientRect();
      const changes=[];
      for(const el of document.querySelectorAll(anchors)){
        if(!el.getClientRects().length)continue;
        const pos=point(el);
        const top=el.closest(".topbar")?0:origin.y;
        // The mobile row aligns as a group. Per-button snapping introduces uneven gaps.
        if(narrow.matches&&el.matches(".slide-indicator")){
          changes.push([el,0,0]);
          continue;
        }
        let dx=shift(pos.x-origin.x,x);
        const edge=el.dataset.heroEdge;
        if(edge==="left"||edge==="right"||edge==="center"){
          // A snapped header stays flush even when the viewport or language changes.
          const rect=el.getBoundingClientRect();
          const delta=edge==="center"?(hero.left+hero.right-rect.left-rect.right)/2:hero[edge]-rect[edge];
          dx=(parseFloat(el.style.getPropertyValue("--align-x"))||0)+delta;
        }
        changes.push([el,dx,shift(pos.y-top,dy)]);
      }
      for(const [el,dx,dy] of changes){
        el.classList.add("grid-aligned");
        el.style.setProperty("--align-x",dx.toFixed(3)+"px");
        el.style.setProperty("--align-y",dy.toFixed(3)+"px");
      }
      if(studio)document.dispatchEvent(new Event("studio-position"));
    }
    const observer=new ResizeObserver(sync);
    for(const el of document.querySelectorAll(anchors+",#availability,#projectGrid,.showcase,#heroSlides,.about-section,.contact-section,.contact-panel,body"))observer.observe(el);
    window.addEventListener("resize",sync,{passive:true});
    document.fonts.ready.then(sync);
    sync();
    return sync;
  }

  function init() {
    if (!studio) bindLiveReload();
    initLanguageToggle();
    applyAppearanceOverrides();
    applyContentOverrides();
    if(!studio)grid48.shareCaptions(visualStyles(),data.heroSlides);
    applyEnglishContent();
    applyMediaOverrides();
    renderIdentity();
    renderResume();
    renderContactBackground();
    renderHeroCarousel();
    renderWorksHeader();
    renderProjects();
    renderAbout();
    renderSocials();
    registerButtons();
    bindDialog();
    bindResumeDialog();
    bindScrollState();
    bindMobileCoverFocus();
    initReveal();
    stylePage();
    narrow.addEventListener("change",stylePage);
    const align=alignPage();
    bindNavInk();
    bindLettering();
    if (studio) studio.ready(document, stylePage, align);
    requestAnimationFrame(() => document.body.classList.remove("is-loading"));
  }

  init();
})();







