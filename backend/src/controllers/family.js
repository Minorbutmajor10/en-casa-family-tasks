export const respond = (service) => async (req, res) =>
  res.json(await service(req.input, req.user));
