const db = require("../models");
const pagination = require("../utils/pagination");
const { Op, literal } = require("sequelize");
const {
    uploadBannerImage,
    deleteStoredBannerImage,
    cleanupBannerUploads,
    rollbackBannerUploads,
} = require("../services/bannerImageStorage");

const { Banner } = db;
const REMOTE_FOLDER = "banners";

exports.createBanner = async (req, res) => {
    const files = req.files || {};
    const uploadedImages = [];
    let saved = false;

    try {

        const { banner_name, status, language } = req.body;

        if (!banner_name) {
            return res.status(400).json({
                status: "error",
                message: "Banner name is required"
            });
        }

        const websiteFile = files["website_image"]?.[0];
        const mobileFile = files["mobile_image"]?.[0];

        if (!websiteFile && !mobileFile) {
            return res.status(400).json({
                status: "error",
                message: "At least one image (website or mobile) is required"
            });
        }

        const parsedLanguage = language ? JSON.parse(language) : ["All"];
        const websiteImage = websiteFile
            ? await uploadBannerImage(websiteFile, REMOTE_FOLDER)
            : null;
        if (websiteImage) uploadedImages.push(websiteImage);
        const mobileImage = mobileFile
            ? await uploadBannerImage(mobileFile, REMOTE_FOLDER)
            : null;
        if (mobileImage) uploadedImages.push(mobileImage);

        const banner = await Banner.create({
            banner_name,
            website_image: websiteImage,
            mobile_image: mobileImage,
            status,
            language: parsedLanguage
        });

        saved = true;

        return res.status(200).json({
            status: "success",
            message: "Banner created successfully",
            banner
        });


    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Failed to create banner",
            error: error.message
        });
    } finally {
        await cleanupBannerUploads(files);
        if (!saved) await rollbackBannerUploads(uploadedImages, REMOTE_FOLDER);
    }
};


exports.getAllBanner = async (req, res) => {
    try {

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;

        let where = {};

        if (req.query.status) {
            where.status = req.query.status;
        }
        if (req.query.search) {
            where.banner_name = {
                [Op.like]: `%${req.query.search}%`
            };
        }

        if (req.query.language) {
            where = {
                ...where,
                [Op.and]: literal(`JSON_CONTAINS(language, '["${req.query.language}"]')`)
            };
        }

        const result = await pagination(Banner, { page, limit, where });

        return res.status(200).json({
            status: "success",
            message: "Banners fetched successfully.",
            data: result
        });

    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Failed to fetch banners",
            error: error.message
        });
    }
};

exports.getBannerById = async (req, res) => {
    const { id } = req.params;
    try {
        const banner = await Banner.findByPk(id);

        if (!banner) {
            return res.status(404).json({ status: "error", message: "Banner not found." });
        }

        return res.status(200).json({ status: "success", message: "Banner fetched successfully.", banner });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Failed to fetch banner.", error: error.message });
    }
};

exports.updateBannerStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    try {
        const banner = await Banner.findByPk(id);

        if (!banner) {
            return res.status(404).json({ status: "error", message: "Banner not found." });
        }

        if (!status) {
            return res.status(400).json({ status: "error", message: "Status is required." });
        }

        banner.status = status;
        await banner.save();

        return res.status(200).json({ status: "success", message: "Banner status updated successfully.", banner });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Failed to update banner status.", error: error.message });
    }
};


exports.updateBanner = async (req, res) => {
    const files = req.files || {};
    const uploadedImages = [];
    let saved = false;

    try {
        const { id } = req.params;
        const { banner_name, status, language } = req.body;

        const banner = await Banner.findByPk(id);
        if (!banner) {
            return res.status(404).json({ status: "error", message: "Banner not found." });
        }

        let parsedLanguage = banner.language;
        if (language) {
            try {
                parsedLanguage = JSON.parse(language);
            } catch (e) {
                return res.status(400).json({ status: "error", message: "Invalid language format. Must be a JSON array string." });
            }
        }

        const websiteFile = files["website_image"]?.[0];
        const mobileFile = files["mobile_image"]?.[0];
        const oldWebsiteImage = banner.website_image;
        const oldMobileImage = banner.mobile_image;

        const websiteImage = websiteFile
            ? await uploadBannerImage(websiteFile, REMOTE_FOLDER)
            : null;
        if (websiteImage) uploadedImages.push(websiteImage);
        const mobileImage = mobileFile
            ? await uploadBannerImage(mobileFile, REMOTE_FOLDER)
            : null;
        if (mobileImage) uploadedImages.push(mobileImage);

        // Update banner fields
        banner.banner_name = banner_name || banner.banner_name;
        banner.status = status || banner.status;
        banner.language = parsedLanguage;
        if (websiteImage) banner.website_image = websiteImage;
        if (mobileImage) banner.mobile_image = mobileImage;

        await banner.save();
        saved = true;

        if (websiteImage && oldWebsiteImage) {
            try {
                await deleteStoredBannerImage(oldWebsiteImage, REMOTE_FOLDER);
            } catch (error) {
                console.warn("Failed to delete previous website banner:", error.message);
            }
        }
        if (mobileImage && oldMobileImage) {
            try {
                await deleteStoredBannerImage(oldMobileImage, REMOTE_FOLDER);
            } catch (error) {
                console.warn("Failed to delete previous mobile banner:", error.message);
            }
        }

        return res.status(200).json({
            status: "success",
            message: "Banner updated successfully.",
            banner
        });

    } catch (error) {
        return res.status(500).json({
            status: "error",
            message: "Failed to update banner.",
            error: error.message
        });
    } finally {
        await cleanupBannerUploads(files);
        if (!saved) await rollbackBannerUploads(uploadedImages, REMOTE_FOLDER);
    }

};


exports.deleteBanner = async (req, res) => {
    try {
        const { id } = req.params;

        const banner = await Banner.findByPk(id);
        if (!banner) {
            return res.status(404).json({ status: "error", message: "Banner not found." });
        }

        await banner.destroy();

        if (banner.website_image) {
            try {
                await deleteStoredBannerImage(banner.website_image, REMOTE_FOLDER);
            } catch (err) {
                console.warn("Failed to delete website banner:", err.message);
            }
        }

        if (banner.mobile_image) {
            try {
                await deleteStoredBannerImage(banner.mobile_image, REMOTE_FOLDER);
            } catch (err) {
                console.warn("Failed to delete mobile banner:", err.message);
            }
        }

        return res.status(200).json({
            status: "success",
            message: "Banner deleted successfully."
        });

    } catch (error) {
        return res.status(500).json({
            status: "error",
            message: "Failed to delete banner.",
            error: error.message
        });
    }
};
