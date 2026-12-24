const F=require('./factory')
// Temporary PR 14 import, bound to the verified tester's existing HttpOnly cookie.
module.exports=c=>!!(c?.vietnamPreview&&!c.live&&c.enabled&&c.token&&Date.now()<Date.parse('2026-12-25T19:42:43Z')&&
 F.digest('dp002-import:'+F.digest(c.token))==='d9aceb8fc6e7d1a8d184f4dbd5b5e69e8d725852a2bee2a174f7d7a7236a5010')
