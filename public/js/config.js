// public/js/config.js
window.CREATOR_CONFIG = {
    creator: {
        name: "Prashanth K.S",
        navTitle: "Support Prashanth",
        tagline: "Building Free Tools. Powered by Your Support.",
        // Place your actual images in /public/assets/ with these names (or update paths here)
        profileImage: "/assets/profile.jpg",
        bannerImage: "/assets/banner.png",
        bio: [
            "Hey, I'm Prashanth! I'm an independent developer building useful online tools that everyone can access for free.",
            "Every project takes time, effort, and resources to build and maintain. Your support helps me cover AI API costs, hosting expenses, develop new features, and keep these tools free for everyone.",
            "If something I've built has helped you, consider supporting my journey. Every little contribution makes a difference."
        ]
    },

    // Clickable project badges
    projects: [
        {
            name: "Easy Resume AI",
            url: "https://easyresume-ai.vercel.app/",
            badgeIcon: "📄"
        },
        {
            name: "AstroAnimate",
            url: "#PLACEHOLDER_ASTROANIMATE_URL", // Replace with your actual AstroAnimate URL when ready
            badgeIcon: "✨"
        }
    ],

    currencies: {
        INR: {
            symbol: "₹",
            code: "INR",
            presets: [50, 100, 250, 500, 1000],
            defaultAmount: 100,
            min: 10,
            max: 100000,
            placeholder: "Enter custom amount (₹10 – ₹1,00,000)"
        },
        USD: {
            symbol: "$",
            code: "USD",
            presets: [5, 10, 25, 50, 100],
            defaultAmount: 5,
            min: 1,
            max: 1000,
            placeholder: "Enter custom amount ($1 – $1,000)"
        }
    },

    defaultCurrency: "INR",

    footer: {
        copyright: "Built with ❤️ by Prashanth K.S",
        subtext: "Supporting independent development and free tools.",
        platformDisclosure: "Direct support • No creator-platform commission"
    }
};