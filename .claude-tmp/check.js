const babel=require('@babel/core');
for (const f of process.argv.slice(2)) { try { babel.transformFileSync(f,{presets:['module:@react-native/babel-preset'],babelrc:false,configFile:false}); console.log('OK',f);} catch(e){ console.log('ERR',f,e.message.split('\n')[0]); } }
