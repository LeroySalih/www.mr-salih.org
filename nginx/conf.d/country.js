// Hands the container's INSTALLATION_COUNTRY to nginx (see country.conf). Empty when it is not set.
export default { installation: () => (process.env.INSTALLATION_COUNTRY || "").trim() };
