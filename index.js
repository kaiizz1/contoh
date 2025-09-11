const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');

const token = '8338487128:AAHGde2AB9Ja5HJkzHE5rEC0qwJF9n_AvH0';
const bot = new TelegramBot(token, { polling: true });

let targetGroups = new Set();
let autoForwardInterval = null;
let forwardChatId = null;
let forwardMessageId = null;

let premiumUsers = [];
let adminUsers = [];

if (fs.existsSync('premium.json')) {
    const data = JSON.parse(fs.readFileSync('premium.json'));
    premiumUsers = data.premium || [];
    adminUsers = data.admin || [];
} else {
    console.warn('⚠️ File premium.json tidak ditemukan.');
}

if (fs.existsSync('groups.json')) {
    targetGroups = new Set(JSON.parse(fs.readFileSync('groups.json')));
}

function saveGroups() {
    fs.writeFileSync('groups.json', JSON.stringify([...targetGroups]));
}

async function bcUser(bot, text) {
  for (let id of users) {
    try {
      await bot.telegram.sendMessage(id, `📢 From Owner : \n\n${text}`)
      await new Promise(r => setTimeout(r, 500)) // kasih delay biar aman
    } catch (e) {
      console.log(`Gagal kirim ke ${id}`)
    }
  }
}

bot.on('message', (msg) => {
    const chatId = msg.chat.id;

    if ((msg.chat.type === 'group' || msg.chat.type === 'supergroup') && !msg.from.is_bot) {
        if (!targetGroups.has(chatId)) {
            targetGroups.add(chatId);
            saveGroups();
            console.log(`✅ Grup baru ditambahkan: ${chatId}`);
        }
    }
});

bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  const caption = `
\`\`\`
Haloo Aku Adalah Bot Jasher Yang Dikembangkan Oleh @KaiiGood

Fitur:
⌬ /set → Balas pesan lalu simpan untuk diteruskan
⌬ /share → Meneruskan pesan ke semua group
⌬ /bcuser →Broadcast Ke Pengguna Bot
⌬ /auto  → Auto forward
⌬ /addprem → Menambahkan pengguna ke premium
⌬ /delprem → Menghapus pengguna premium
⌬ /cekid → Mengecek user
⌬ /backup → Mengirim backup file script 

📁 Grup terdaftar: ${targetGroups.size}
\`\`\`
  `;

  bot.sendPhoto(chatId, 'https://files.catbox.moe/zu79t8.JPG', {
    caption: caption.trim(),
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: 'ᴀᴅᴅ ᴍᴇ ᴛᴏ ʏᴏᴜʀ ɢʀᴏᴜᴘ',
            url: 'https://t.me/JasherKaii_botstartgroup=true' // Ganti dengan link kamu
          }
        ]
      ]
    }
  });
});

bot.onText(/\/set/, (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;

    if (!adminUsers.includes(userId)) {
        return bot.sendMessage(chatId, '❌ Fitur ini hanya untuk Admin');
    }

    if (!msg.reply_to_message) {
        return bot.sendMessage(chatId, '**❌ Gunakan /set dengan membalas pesan yang ingin disimpan.**');
    }

    forwardChatId = chatId;
    forwardMessageId = msg.reply_to_message.message_id;
    bot.sendMessage(chatId, '**✅ Pesan berhasil disimpan untuk diteruskan.**');
});

bot.onText(/\/share/, (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;

    if (!premiumUsers.includes(userId)) {
        return bot.sendMessage(chatId, '**❌ Fitur ini hanya untuk user premium.**');
    }

    if (!forwardChatId || !forwardMessageId) {
        return bot.sendMessage(chatId, '**❌ Belum ada pesan yang diset. Gunakan /set.**');
    }

    targetGroups.forEach(groupId => {
        bot.forwardMessage(groupId, forwardChatId, forwardMessageId).catch(err => {
            console.log(`**Gagal kirim ke ${groupId}: ${err.message}**`);
        });
    });

    bot.sendMessage(chatId, `**✅ Pesan diforward ke ${targetGroups.size} group.**`);
});

bot.onText(/\/auto/, (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;

    if (!adminUsers.includes(userId)) {
        return bot.sendMessage(chatId, '**❌ Fitur ini hanya untuk Admin**');
    }

    if (!forwardChatId || !forwardMessageId) {
        return bot.sendMessage(chatId, '**❌ Belum ada pesan yang diset. Gunakan /set.**');
    }

    if (autoForwardInterval) {
        clearInterval(autoForwardInterval);
        autoForwardInterval = null;
        return bot.sendMessage(chatId, '**❌ Auto forward dimatikan.**');
    }

    autoForwardInterval = setInterval(() => {
        targetGroups.forEach(groupId => {
            bot.forwardMessage(groupId, forwardChatId, forwardMessageId).catch(() => {});
        });
    }, 5 * 60 * 1000); // 5 menit

    bot.sendMessage(chatId, `**✅ Auto forward aktif setiap 5 menit ke ${targetGroups.size} group.**`);
});

bot.onText(/\/addprem (\d+)/, (msg, match) => {
    const userId = msg.from.id;
    const targetId = parseInt(match[1]);

    if (!adminUsers.includes(userId)) {
        return bot.sendMessage(msg.chat.id, '**❌ Kamu bukan owner!**');
    }

    if (!premiumUsers.includes(targetId)) {
        premiumUsers.push(targetId);
        fs.writeFileSync('premium.json', JSON.stringify({
            premium: premiumUsers,
            admin: adminUsers
        }, null, 2));
        bot.sendMessage(msg.chat.id, `✅ User ${targetId} sekarang jadi premium.`);
    } else {
        bot.sendMessage(msg.chat.id, `**⚠️ User ${targetId} sudah jadi premium.**`);
    }
});

bot.onText(/\/delprem (\d+)/, (msg, match) => {
    const userId = msg.from.id;
    const targetId = parseInt(match[1]);

    if (!adminUsers.includes(userId)) {
        return bot.sendMessage(msg.chat.id, '❌ Kamu bukan owner!');
    }

    if (premiumUsers.includes(targetId)) {
        // Hapus user dari daftar premium
        premiumUsers = premiumUsers.filter(id => id !== targetId);
        fs.writeFileSync('premium.json', JSON.stringify({
            premium: premiumUsers,
            admin: adminUsers
        }, null, 2));

        bot.sendMessage(msg.chat.id, `**✅ User ${targetId} berhasil dihapus dari premium.**`);
    } else {
        bot.sendMessage(msg.chat.id, `**⚠️ User ${targetId} tidak ada di daftar premium.**`);
    }
});

bot.onText(/\/bcuser (\d+)/, async (ctx) => {
  if (ctx.from.id !== ownerId) return ctx.reply('❌ Fitur ini hanya untuk admin!')
  const text = ctx.message.text.split(' ').slice(1).join(' ')
  if (!text) return ctx.reply('Gunakan: /bcuser teks')

  ctx.reply(`Mengirim broadcast ke ${users.size} user...`)
  await bcUser(bot, text) // 👉 panggil function broadcast
  ctx.reply('✅ Broadcast selesai.')
})

bot.onText(/\/cekid/, (msg) => {
    const userId = msg.from.id;
    const username = msg.from.username || 'Tidak ada username';
    const firstName = msg.from.first_name || '';

    bot.sendMessage(msg.chat.id, 
        `🆔 ID Kamu: ${userId}\n` +
        `👤 Nama: ${firstName}\n` +
        `📛 Username: @${username}`
    );
});

const { execSync } = require('child_process'); // Pastikan baris ini di atas file kamu

bot.onText(/\/backup/, async (msg) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;

  if (!adminUsers.includes(userId)) {
    return bot.sendMessage(chatId, '**❌ Kamu bukan owner!**', { parse_mode: 'Markdown' });
  }

  bot.sendMessage(chatId, '**📁 Mengumpulkan semua file ke folder...**', {
    parse_mode: 'Markdown',
  });

  try {
    const ls = execSync('ls')
      .toString()
      .split('\n')
      .filter((file) =>
        file !== 'node_modules' &&
        file !== 'session' &&
        file !== 'package-lock.json' &&
        file !== 'yarn.lock' &&
        file !== '.npm' &&
        file !== '.cache' &&
        file !== ''
      );

    execSync(`zip -r Script-Jaseb.zip ${ls.join(' ')}`);

    await bot.sendDocument(chatId, './Script-Jaseb.zip', {
      caption: '**✅ Sukses backup Script!**',
      parse_mode: 'Markdown',
    });

    execSync('rm -rf Script-Jaseb.zip');
  } catch (err) {
    console.error(err);
    bot.sendMessage(chatId, '**❌ Gagal melakukan backup script.**', {
      parse_mode: 'Markdown',
    });
  }
});