const config = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./node_modules/antd/es/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        phone: "768px",
      },
      colors: {
        // Trading colors - Buy/Long/Profit (Green)
        buy: "#2EBD85",
        long: "#2EBD85",
        profit: "#2EBD85",
        positive: "#2EBD85",

        // Trading colors - Sell/Short/Loss (Red)
        sell: "#F6465D",
        short: "#F6465D",
        loss: "#F6465D",
        negative: "#F6465D",
      },
    },
  },
  plugins: [],
};

export default config;
