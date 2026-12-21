const fs = require("fs");
const {
  uploadToCpanel,
  deleteFromCpanel,
} = require("./uploadToCpanel");

async function uploadBannerImage(file, remoteFolder) {
  return uploadToCpanel(file.path, remoteFolder, file.filename);
}

async function deleteStoredBannerImage(image, remoteFolder) {
  if (!image) return;

  if (/^https?:\/\//i.test(image)) {
    const url = new URL(image);
    const expectedPath = `/${remoteFolder}/`;

    if (
      url.hostname === "thaalam.ch" &&
      url.pathname.startsWith(expectedPath)
    ) {
      const fileName = decodeURIComponent(url.pathname.slice(expectedPath.length));
      if (fileName && !fileName.includes("/")) {
        await deleteFromCpanel(remoteFolder, fileName);
      }
    }

    return;
  }

  if (fs.existsSync(image)) {
    await fs.promises.unlink(image);
  }
}

async function cleanupBannerUploads(files) {
  for (const file of Object.values(files || {}).flat()) {
    if (!file?.path || !fs.existsSync(file.path)) continue;

    try {
      await fs.promises.unlink(file.path);
    } catch (error) {
      console.warn("Failed to delete temporary banner image:", error.message);
    }
  }
}

async function rollbackBannerUploads(images, remoteFolder) {
  for (const image of images) {
    try {
      await deleteStoredBannerImage(image, remoteFolder);
    } catch (error) {
      console.warn("Failed to delete uploaded banner image:", error.message);
    }
  }
}

module.exports = {
  uploadBannerImage,
  deleteStoredBannerImage,
  cleanupBannerUploads,
  rollbackBannerUploads,
};
