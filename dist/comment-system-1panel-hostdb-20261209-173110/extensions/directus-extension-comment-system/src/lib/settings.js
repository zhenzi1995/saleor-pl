export async function getAppSettings(database) {
  const row = await database('app_settings').where({ id: 'default' }).first();
  return row ?? {};
}
