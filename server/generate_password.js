const bcrypt = require('bcrypt');

// 生成密码 "123456" 的 bcrypt 哈希值
const password = '123456';
const saltRounds = 10;

bcrypt.hash(password, saltRounds, (err, hash) => {
    if (err) {
        console.error('Error:', err);
    } else {
        console.log('Password:', password);
        console.log('Bcrypt Hash:', hash);
        console.log('\n请将以下哈希值复制到数据库中:');
        console.log(hash);
    }
});
