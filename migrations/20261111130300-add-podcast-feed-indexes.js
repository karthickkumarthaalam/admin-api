"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.addIndex(
      "podcasts",
      ["status", "deletedAt", "date", "id"],
      { name: "podcasts_status_deletedAt_date_id_idx" },
    );

    await queryInterface.addIndex(
      "podcasts",
      ["category_id", "status", "deletedAt", "date", "id"],
      { name: "podcasts_category_status_deletedAt_date_id_idx" },
    );

    await queryInterface.addIndex(
      "podcasts",
      ["system_user_id", "status", "deletedAt", "date", "id"],
      { name: "podcasts_system_user_status_deletedAt_date_id_idx" },
    );

    await queryInterface.addIndex(
      "podcasts",
      ["podcast_creator_id", "status", "deletedAt", "date", "id"],
      { name: "podcasts_creator_status_deletedAt_date_id_idx" },
    );

    await queryInterface.addIndex("podcasts", ["slug"], {
      name: "podcasts_slug_idx",
    });

    await queryInterface.addIndex("podcast_comments", ["podcast_id"], {
      name: "podcast_comments_podcast_id_idx",
    });

    await queryInterface.addIndex(
      "podcast_reactions",
      ["podcast_id", "reaction"],
      { name: "podcast_reactions_podcast_id_reaction_idx" },
    );
  },

  async down(queryInterface) {
    await queryInterface.removeIndex(
      "podcast_reactions",
      "podcast_reactions_podcast_id_reaction_idx",
    );
    await queryInterface.removeIndex(
      "podcast_comments",
      "podcast_comments_podcast_id_idx",
    );
    await queryInterface.removeIndex("podcasts", "podcasts_slug_idx");
    await queryInterface.removeIndex(
      "podcasts",
      "podcasts_creator_status_deletedAt_date_id_idx",
    );
    await queryInterface.removeIndex(
      "podcasts",
      "podcasts_system_user_status_deletedAt_date_id_idx",
    );
    await queryInterface.removeIndex(
      "podcasts",
      "podcasts_category_status_deletedAt_date_id_idx",
    );
    await queryInterface.removeIndex(
      "podcasts",
      "podcasts_status_deletedAt_date_id_idx",
    );
  },
};
