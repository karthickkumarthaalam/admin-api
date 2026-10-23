const db = require("../models");
const { SystemUsers, Podcast, ProgramCategory, PopupBanner } = db;

exports.getHomePage = async (req, res) => {
  try {
    const [popupBanner, rjs, podcasts, shows] = await Promise.all([
      PopupBanner.findAll({
        where: {
          status: "active",
        },
        attributes: ["id", "website_image", "status"],
      }),

      SystemUsers.findAll({
        where: {
          show_profile: true,
        },
        attributes: ["id", "name", "image_url", "description"],
      }),

      Podcast.findAll({
        where: {
          status: "approved",
        },
        limit: 4,
        order: [["date", "DESC"]],
        attributes: ["id", "title", "duration", "image_url"],
      }),

      ProgramCategory.findAll({
        where: {
          status: "active",
        },
        order: [["start_time", "ASC"]],
        attributes: ["id", "category", "start_time", "end_time", "image_url"],
      }),
    ]);

    return res.status(200).json({
      message: "Homepage data fetched successfully",
      data: {
        popup_banner: popupBanner,
        rjs,
        podcasts,
        shows,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error fetching homepage data",
      error: error.message,
    });
  }
};
