export default {
  routes: [
    {
      method: "GET",
      path: "/media/:key(.*)",
      handler: "media.serve",
      config: {
        auth: false,
        policies: [],
        middlewares: [],
      },
    },
    {
      method: "HEAD",
      path: "/media/:key(.*)",
      handler: "media.serve",
      config: {
        auth: false,
        policies: [],
        middlewares: [],
      },
    },
  ],
};
