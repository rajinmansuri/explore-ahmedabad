export async function loadMap() {
  const load = async (file) => {
    const response = await fetch(
      new URL("../../dist/" + file, import.meta.url),
    );
    if (!response.ok) throw new Error("Could not load " + file);
    return response.json();
  };
  const [map, skyline] = await Promise.all([
    load("map.json"),
    load("skyline.json"),
  ]);
  return { ...map, skyline };
}
