const db = require("../models");
const { PopupBanner } = db;
const {
    uploadBannerImage,
    deleteStoredBannerImage,
    cleanupBannerUploads,
    rollbackBannerUploads,
} = require("../services/bannerImageStorage");
const REMOTE_FOLDER = "popupBanner";

exports.createOrUpdateBanner = async (req, res) => {
    const files = req.files || {};
    const uploadedImages = [];
    let saved = false;

    try {
        const { language, status } = req.body;
        const websiteFile = files["website_image"]?.[0];
        const mobileFile = files["mobile_image"]?.[0];

        const parsedLanguage = language ? JSON.parse(language) : ["All"];

        let popupBanner = await PopupBanner.findOne();
        const oldWebsiteImage = popupBanner?.website_image;
        const oldMobileImage = popupBanner?.mobile_image;

        if (!popupBanner && !websiteFile && !mobileFile) {
            return res.status(400).json({
                status: "error",
                message: "At least one image (website or mobile) is required.",
            });
        }

        const websiteImage = websiteFile
            ? await uploadBannerImage(websiteFile, REMOTE_FOLDER)
            : null;
        if (websiteImage) uploadedImages.push(websiteImage);
        const mobileImage = mobileFile
            ? await uploadBannerImage(mobileFile, REMOTE_FOLDER)
            : null;
        if (mobileImage) uploadedImages.push(mobileImage);

        if (popupBanner) {
            if (websiteImage) popupBanner.website_image = websiteImage;
            if (mobileImage) popupBanner.mobile_image = mobileImage;
            popupBanner.language = parsedLanguage;

            await popupBanner.save();
            saved = true;

            if (websiteImage && oldWebsiteImage) {
                try {
                    await deleteStoredBannerImage(oldWebsiteImage, REMOTE_FOLDER);
                } catch (error) {
                    console.warn("Failed to delete previous popup website banner:", error.message);
                }
            }
            if (mobileImage && oldMobileImage) {
                try {
                    await deleteStoredBannerImage(oldMobileImage, REMOTE_FOLDER);
                } catch (error) {
                    console.warn("Failed to delete previous popup mobile banner:", error.message);
                }
            }

            return res.status(200).json({
                status: "success",
                message: "Popup banner updated successfully.",
                popupBanner,
            });
        } else {
            popupBanner = await PopupBanner.create({
                website_image: websiteImage,
                mobile_image: mobileImage,
                status: status || "active",
                language: parsedLanguage,
            });
            saved = true;

            return res.status(201).json({
                status: "success",
                message: "Popup banner created successfully.",
                popupBanner,
            });
        }
    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Failed to create or update popup banner.",
            error: error.message,
        });
    } finally {
        await cleanupBannerUploads(files);
        if (!saved) await rollbackBannerUploads(uploadedImages, REMOTE_FOLDER);
    }
};

exports.deleteBanner = async (req, res) => {
    const { id } = req.params;

    try {
        const popupBanner = await PopupBanner.findByPk(id);

        if (!popupBanner) {
            return res.status(404).json({ status: "error", message: "Banner not found." });
        }

        await popupBanner.destroy();

        for (const image of [popupBanner.website_image, popupBanner.mobile_image]) {
            if (!image) continue;
            try {
                await deleteStoredBannerImage(image, REMOTE_FOLDER);
            } catch (error) {
                console.warn("Failed to delete popup banner image:", error.message);
            }
        }

        return res.status(200).json({
            status: "success",
            message: "Banner deleted successfully.",
        });
    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Failed to delete banner.",
            error: error.message,
        });
    }
};

exports.listBanners = async (req, res) => {
    try {
        const { status } = req.query;

        const whereConditions = {};
        if (status) {
            whereConditions.status = status;
        }

        const banners = await PopupBanner.findAll({
            where: whereConditions
        });

        return res.status(200).json({
            status: "success",
            data: banners,
        });
    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Failed to fetch banners.",
            error: error.message,
        });
    }
};

exports.updateBannerStatus = async (req, res) => {
    const { status } = req.body;

    try {
        if (!status || !["active", "in-active"].includes(status)) {
            return res.status(400).json({
                status: "error",
                message: "Valid status is required. Allowed values: 'active' or 'in-active'."
            });
        }

        const banner = await PopupBanner.findOne();

        if (!banner) {
            return res.status(404).json({
                status: "error",
                message: "No popup banner found to update."
            });
        }

        banner.status = status;
        await banner.save();

        return res.status(200).json({
            status: "success",
            message: `Banner status updated to '${status}'.`,
            banner
        });
    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Failed to update popup banner status.",
            error: error.message
        });
    }
};
