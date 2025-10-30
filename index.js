const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');
const cheerio = require('cheerio');
const moment = require('moment');
const fs = require('fs');
const path = require('path');

const BOT_TOKEN = '7808177610:AAFrgR4l9Nm4K7sKTwUiqJJN5hnRNmxmdDQ';
const bot = new TelegramBot(BOT_TOKEN, { polling: true });

// معالجة الأخطاء
process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// كلمات الدول بشكل مبسط
const COUNTRY_KEYWORDS = {
    'السعودية': 'SA', 'السعوديه': 'SA', 'المملكة': 'SA', 'الرياض': 'SA', 'جدة': 'SA', 'مكة': 'SA',
    'اليمن': 'YE', 'صنعاء': 'YE',
    'مصر': 'EG', 'القاهرة': 'EG', 'مصري': 'EG',
    'الإمارات': 'AE', 'الامارات': 'AE', 'دبي': 'AE', 'ابوظبي': 'AE',
    'قطر': 'QA', 'الدوحة': 'QA',
    'البحرين': 'BH', 'المنامة': 'BH',
    'الكويت': 'KW',
    'عمان': 'OM', 'مسقط': 'OM',
    'الأردن': 'JO', 'الاردن': 'JO',
    'لبنان': 'LB', 'بيروت': 'LB',
    'سوريا': 'SY', 'دمشق': 'SY',
    'العراق': 'IQ', 'بغداد': 'IQ',
    'فلسطين': 'PS', 'غزة': 'PS',
    'السودان': 'SD',
    'الجزائر': 'DZ',
    'المغرب': 'MA',
    'تونس': 'TN',
    'ليبيا': 'LY',
    'امريكا': 'US', 'أمريكا': 'US', 'الولايات': 'US', 'نيويورك': 'US',
    'كندا': 'CA',
    'بريطانيا': 'GB', 'انجلترا': 'GB', 'لندن': 'GB',
    'فرنسا': 'FR', 'باريس': 'FR',
    'ألمانيا': 'DE', 'المانيا': 'DE',
    'تركيا': 'TR', 'اسطنبول': 'TR',
    'روسيا': 'RU',
    'الهند': 'IN',
    'باكستان': 'PK',
    'الصين': 'CN',
    'اليابان': 'JP'
};

const COUNTRY_NAMES = {
    'SA': 'السعودية', 'YE': 'اليمن', 'EG': 'مصر', 'AE': 'الإمارات', 
    'QA': 'قطر', 'BH': 'البحرين', 'KW': 'الكويت', 'OM': 'عمان',
    'JO': 'الأردن', 'LB': 'لبنان', 'SY': 'سوريا', 'IQ': 'العراق',
    'PS': 'فلسطين', 'SD': 'السودان', 'DZ': 'الجزائر', 'MA': 'المغرب',
    'TN': 'تونس', 'LY': 'ليبيا', 'US': 'أمريكا', 'CA': 'كندا',
    'GB': 'بريطانيا', 'FR': 'فرنسا', 'DE': 'ألمانيا', 'TR': 'تركيا',
    'RU': 'روسيا', 'IN': 'الهند', 'PK': 'باكستان', 'CN': 'الصين', 'JP': 'اليابان'
};

// دالة بسيطة لاكتشاف الدولة
function findCountry(text) {
    if (!text) return null;
    
    const cleanText = text.toLowerCase();
    
    for (const [keyword, code] of Object.entries(COUNTRY_KEYWORDS)) {
        if (cleanText.includes(keyword.toLowerCase())) {
            return code;
        }
    }
    
    return null;
}

// دالة العلم
function getFlag(code) {
    const flags = {
        'SA': '🇸🇦', 'YE': '🇾🇪', 'EG': '🇪🇬', 'AE': '🇦🇪', 'QA': '🇶🇦',
        'BH': '🇧🇭', 'KW': '🇰🇼', 'OM': '🇴🇲', 'JO': '🇯🇴', 'LB': '🇱🇧',
        'SY': '🇸🇾', 'IQ': '🇮🇶', 'PS': '🇵🇸', 'SD': '🇸🇩', 'DZ': '🇩🇿',
        'MA': '🇲🇦', 'TN': '🇹🇳', 'LY': '🇱🇾', 'US': '🇺🇸', 'CA': '🇨🇦',
        'GB': '🇬🇧', 'FR': '🇫🇷', 'DE': '🇩🇪', 'TR': '🇹🇷', 'RU': '🇷🇺',
        'IN': '🇮🇳', 'PK': '🇵🇰', 'CN': '🇨🇳', 'JP': '🇯🇵'
    };
    return flags[code] || '🏳️';
}

// تنظيف الملفات المؤقتة
function cleanFiles() {
    try {
        if (!fs.existsSync('./temp')) return;
        const files = fs.readdirSync('./temp');
        const now = Date.now();
        files.forEach(file => {
            const filePath = path.join('./temp', file);
            try {
                const stats = fs.statSync(filePath);
                if (now - stats.mtime.getTime() > 300000) {
                    fs.unlinkSync(filePath);
                }
            } catch (e) {}
        });
    } catch (e) {}
}

// إنشاء مجلد مؤقت
if (!fs.existsSync('./temp')) {
    fs.mkdirSync('./temp', { recursive: true });
}

setInterval(cleanFiles, 300000);

// أوامر البوت
bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, `مرحباً! 👋

أرسل لي اسم مستخدم تيك توك فقط (بدون @) وسأجلب لك جميع المعلومات عنه.

مثال:
\`tiktok_user\`
\`username123\``, { parse_mode: 'Markdown' });
});

bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text;

    if (!text || text.startsWith('/')) return;

    const username = text.trim().replace('@', '');
    
    if (!username) {
        return bot.sendMessage(chatId, '❌ أرسل اسم مستخدم صحيح');
    }

    let waitMsg;
    
    try {
        waitMsg = await bot.sendMessage(chatId, '⏳ جاري البحث عن المعلومات...');

        const headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Accept': 'application/json',
            'Accept-Language': 'en-US,en;q=0.9,ar;q=0.8'
        };

        // المحاولة الأولى مع API
        let userData = null;
        try {
            const apiUrl = `https://www.tiktok.com/node/share/user/@${username}`;
            const response = await axios.get(apiUrl, { headers, timeout: 10000 });
            if (response.data.userInfo) {
                userData = response.data.userInfo;
            }
        } catch (e) {}

        // إذا فشلت المحاولة الأولى، جرب السكريبتينغ
        if (!userData) {
            try {
                const webUrl = `https://www.tiktok.com/@${username}`;
                const response = await axios.get(webUrl, { headers, timeout: 10000 });
                const $ = cheerio.load(response.data);
                
                const scriptContent = $('#__UNIVERSAL_DATA_FOR_REHYDRATION__').html();
                if (scriptContent) {
                    const data = JSON.parse(scriptContent);
                    userData = data?.__DEFAULT_SCOPE__?.['webapp.user-detail']?.userInfo;
                }
            } catch (e) {
                throw new Error('لم يتم العثور على المستخدم');
            }
        }

        if (!userData || !userData.user) {
            throw new Error('لم يتم العثور على المستخدم');
        }

        const user = userData.user;
        const stats = userData.stats || {};

        // استخراج المعلومات
        const name = user.nickname || 'غير معروف';
        const bio = user.signature || 'لا يوجد';
        const followers = stats.followerCount || 0;
        const following = stats.followingCount || 0;
        const likes = stats.heartCount || 0;
        const videos = stats.videoCount || 0;
        const isPrivate = user.privateAccount ? 'نعم' : 'لا';
        const isVerified = user.verified ? 'موثق ✅' : 'غير موثق';
        const avatar = user.avatarLarger || '';

        // البحث عن الدولة - طريقة بسيطة ومضمونة
        let countryCode = null;
        let countryName = 'غير معروف';
        
        // من المنطقة
        if (user.region) {
            countryCode = user.region.toUpperCase();
            if (COUNTRY_NAMES[countryCode]) {
                countryName = COUNTRY_NAMES[countryCode];
            }
        }
        
        // من البايو
        if (!countryCode && bio !== 'لا يوجد') {
            countryCode = findCountry(bio);
            if (countryCode) {
                countryName = COUNTRY_NAMES[countryCode] || 'غير معروف';
            }
        }
        
        // من الاسم
        if (!countryCode) {
            countryCode = findCountry(name);
            if (countryCode) {
                countryName = COUNTRY_NAMES[countryCode] || 'غير معروف';
            }
        }

        const flag = getFlag(countryCode);

        // تاريخ الإنشاء
        let createDate = 'غير معروف';
        if (user.createTime) {
            createDate = moment.unix(user.createTime).format('YYYY-MM-DD HH:mm:ss');
        }

        // إنشاء النتيجة
        const result = `
📱 *معلومات حساب تيك توك* 📱

👤 *الاسم:* ${name}
🔖 *يوزر:* @${username}
${isVerified}

📊 *الإحصائيات:*
👥 *المتابعون:* ${followers.toLocaleString()}
👁️ *يتابع:* ${following.toLocaleString()}  
❤️ *الإعجابات:* ${likes.toLocaleString()}
🎬 *المقاطع:* ${videos.toLocaleString()}

📍 *الدولة:* ${flag} ${countryName}
🔒 *حساب خاص:* ${isPrivate}
📅 *تاريخ الإنشاء:* ${createDate}

📝 *البايو:*
${bio}

🆔 *الرقم:* ${user.id || 'غير متوفر'}
        `;

        // إرسال الصورة إذا موجودة
        if (avatar) {
            try {
                const tempFile = `./temp/${username}_${Date.now()}.jpg`;
                const imageResponse = await axios({
                    method: 'GET',
                    url: avatar,
                    responseType: 'stream',
                    timeout: 8000
                });

                const writer = fs.createWriteStream(tempFile);
                imageResponse.data.pipe(writer);

                await new Promise((resolve, reject) => {
                    writer.on('finish', resolve);
                    writer.on('error', reject);
                });

                await bot.deleteMessage(chatId, waitMsg.message_id);
                await bot.sendPhoto(chatId, tempFile, { 
                    caption: result, 
                    parse_mode: 'Markdown' 
                });

                // حذف الملف بعد 5 ثواني
                setTimeout(() => {
                    try { fs.unlinkSync(tempFile); } catch (e) {}
                }, 5000);

            } catch (error) {
                await bot.deleteMessage(chatId, waitMsg.message_id);
                await bot.sendMessage(chatId, result, { parse_mode: 'Markdown' });
            }
        } else {
            await bot.deleteMessage(chatId, waitMsg.message_id);
            await bot.sendMessage(chatId, result, { parse_mode: 'Markdown' });
        }

    } catch (error) {
        console.error('Error:', error);
        
        let errorMsg = '❌ حدث خطأ: ';
        if (error.message.includes('لم يتم العثور')) {
            errorMsg += 'لم يتم العثور على المستخدم. تأكد من صحة اسم المستخدم.';
        } else if (error.message.includes('timeout')) {
            errorMsg += 'انتهت مدة الطلب. حاول مرة أخرى.';
        } else {
            errorMsg += 'حدث خطأ غير متوقع. حاول مرة أخرى.';
        }

        try {
            if (waitMsg) {
                await bot.deleteMessage(chatId, waitMsg.message_id);
            }
        } catch (e) {}

        await bot.sendMessage(chatId, errorMsg);
    }
});

console.log('🤖 بوت تيك توك شغال!');