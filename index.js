require('dotenv').config();
const { Client, GatewayIntentBits, SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const client = new Client({ 
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
});

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

client.once('ready', async (c) => {
    console.log(`🌌 Cosmo Assistant#1822 ready! Message: "cosmo" or @Cosmo`);
    c.user.setActivity('cosmo help', { type: 'ListeningTo' });
    
    const commands = [
        new SlashCommandBuilder()
            .setName('ping')
            .setDescription('Shows bot latency'),
        new SlashCommandBuilder()
            .setName('ban')
            .setDescription('Ban a user')
            .addUserOption(option =>
                option.setName('target')
                      .setDescription('User to ban')
                      .setRequired(true))
            .addStringOption(option =>
                option.setName('reason')
                      .setDescription('Ban reason')
                      .setRequired(false)),
        new SlashCommandBuilder()
            .setName('purge')
            .setDescription('Delete recent messages')
            .addIntegerOption(option =>
                option.setName('amount')
                      .setDescription('Number of messages')
                      .setRequired(true)
                      .setMinValue(1)
                      .setMaxValue(100))
    ];
    
    await c.application.commands.set(commands);
    console.log('✅ Commands & message AI ready!');
});

// AI MESSAGE TRIGGERS - PLAIN TEXT
client.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    
    const content = message.content.toLowerCase();
    
    if (content.includes('cosmo') || 
        message.mentions.has(client.user) || 
        message.reference) {
        
        await message.channel.sendTyping();
        
        try {
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
            const result = await model.generateContent(content);
            const response = result.response.text().slice(0, 1900);
            
            message.reply(response);
        } catch (error) {
            message.reply('AI error');
            console.error(error);
        }
    }
});

// SLASH COMMANDS - PLAIN TEXT
client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'ping') {
        interaction.reply(`Pong! ${client.ws.ping}ms`);
        return;
    }

    if (!interaction.member.permissions.has(PermissionsBitField.Flags.BanMembers) && interaction.commandName === 'ban') {
        interaction.reply({ content: 'Ban Members permission required', ephemeral: true });
        return;
    }

    if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageMessages) && interaction.commandName === 'purge') {
        interaction.reply({ content: 'Manage Messages permission required', ephemeral: true });
        return;
    }

    if (interaction.commandName === 'ban') {
        const target = interaction.options.getUser('target');
        const reason = interaction.options.getString('reason') || 'No reason';
        try {
            await interaction.guild.members.ban(target, { reason });
            interaction.reply(`${target.tag} banned. Reason: ${reason}`);
        } catch {
            interaction.reply({ content: 'Ban failed', ephemeral: true });
        }
        return;
    }

    if (interaction.commandName === 'purge') {
        const amount = interaction.options.getInteger('amount');
        try {
            const deleted = await interaction.channel.bulkDelete(amount, true);
            interaction.reply({ content: `${deleted.size} messages deleted`, ephemeral: true });
        } catch {
            interaction.reply({ content: 'Purge failed', ephemeral: true });
        }
    }
});

client.login(process.env.DISCORD_TOKEN);