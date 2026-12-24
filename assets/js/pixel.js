(() => {
const factory = typeof window.ecomileFactoryTrackingAllowed === "function";
function trackingAllowed(){if(factory) return window.ecomileFactoryTrackingAllowed();return document.body.dataset.page !== "mysite-home" || (typeof window.ecomileTrackingAllowed === "function" && window.ecomileTrackingAllowed());}
if(!trackingAllowed()) return;
// ======================================================
// ECOMILE Pixel v2
// ======================================================

// Meta Pixel init
!function(f,b,e,v,n,t,s)
{
if(f.fbq)return;
n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;
n.push=n;
n.loaded=!0;
n.version='2.0';
n.queue=[];
t=b.createElement(e);
t.async=!0;
t.src=v;
s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s);

}(window,document,'script',
'https://connect.facebook.net/en_US/fbevents.js');

if(factory) fbq('set','autoConfig',false,'1403441134581587');
fbq('init','1403441134581587');
if(factory){
  window.ecomileFactoryTrack = function(name, params, eventId){
    if(!trackingAllowed()) return false;
    fbq(/^ViewContent_(dp001|pps|Vietnam72h)_7s$/.test(name) ? 'trackCustom' : 'track',name,params,{eventID:eventId});
    (window.dataLayer ||= []).push({event:name,event_id:eventId,...params});
    return true;
  };
  return;
}
fbq('track','PageView');

window.pushTrackingEvent=function(eventName){

if(!eventName || !trackingAllowed()) return;

try{
window.dataLayer=window.dataLayer || [];
window.dataLayer.push({event:eventName});
}catch(error){}

};

window.pushTrackingEvent('PageView');



// ======================================================
// Page mapping
// ======================================================

const body=document.body;

const page=body.dataset.page || "";

const events={
"mysite-home":{
view:"ViewContent_MySite_Home_7s",
demo:"Click_Demo_MySite",
formStart:"Start_Form_MySite",
lead:"Lead_Form_MySite"
},

    // ECOMILE

"ecomile-home":{
view:"ViewContent_Ecomile_Home_7s"
},

// Cases

"cases":{
    view:"ViewContent_Cases_7s"
},

// EasyAds

"easyads":{
view:"ViewContent_EasyAds_7s"
},

"easyads-pricing":{
view:"ViewContent_EasyAds_Pricing_7s"
},

"easyads-contact":{
view:"ViewContent_EasyAds_Contact_7s",
telegram:"Click_Telegram_EasyAds",
messenger:"Click_Messenger_EasyAds",
lead:"Lead_Form_EasyAds"
},

// EasyAds Asia

"easyads-asia":{
view:"ViewContent_EasyAds_Asia_7s"
},

"easyads-asia-pricing":{
view:"ViewContent_EasyAds_Asia_Pricing_7s"
},

"easyads-asia-contact":{
view:"ViewContent_EasyAds_Asia_Contact_7s",
telegram:"Click_Telegram_EasyAds_Asia",
messenger:"Click_Messenger_EasyAds_Asia",
lead:"Lead_Form_EasyAds_Asia"
},

// DiveAds

"diveads":{
view:"ViewContent_DiveAds_7s"
},

"diveads-pricing":{
view:"ViewContent_DiveAds_Pricing_7s"
},

"diveads-contact":{
    view:"ViewContent_DiveAds_Contact_7s",
    telegram:"Click_Telegram_DiveAds",
    messenger:"Click_Messenger_DiveAds",
    lead:"Lead_Form_DiveAds"
},

};



// ======================================================
// 7 seconds ViewContent
// ======================================================

if(events[page]){

setTimeout(function(){

if(!trackingAllowed()) return;
fbq(
'trackCustom',
events[page].view
);

window.pushTrackingEvent(events[page].view);

},7000);

}



// ======================================================
// Click tracking
// ======================================================

document.addEventListener("DOMContentLoaded",function(){

document.querySelectorAll("a").forEach(function(link){

link.addEventListener("click",function(e){

const href=link.getAttribute("href");

if(!href)return;

if(!events[page])return;



// Telegram

if(
    events[page].telegram &&
    (href.includes("t.me") || href.includes("telegram.me"))
){

    e.preventDefault();

    fbq(
        'trackCustom',
        events[page].telegram
    );

window.pushTrackingEvent(events[page].telegram);

    setTimeout(function(){

        window.open(
            href,
            "_blank",
            "noopener"
        );

    },150);

    return;

}



// Messenger

if(
events[page].messenger &&
(href.includes("m.me") || href.includes("messenger.com"))
){

e.preventDefault();

fbq(
'trackCustom',
events[page].messenger
);

window.pushTrackingEvent(events[page].messenger);

setTimeout(function(){

window.open(
href,
"_blank",
"noopener"
);

},150);

return;

}



});

});

});
// ======================================================
// Lead
// ======================================================

window.trackLead=function(){
if(!trackingAllowed()) return;

if(!events[page]) return;

if(!events[page].lead) return;

fbq(
'trackCustom',
events[page].lead
);

window.pushTrackingEvent(events[page].lead);

};

window.trackMySiteEvent=function(type){
if(page !== "mysite-home" || !trackingAllowed()) return;
const name=events[page]?.[type];
if(!name || !["demo","formStart","lead"].includes(type)) return;
fbq("trackCustom",name);
window.pushTrackingEvent(name);
};

})();
