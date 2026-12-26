use anchor_lang::prelude::*;

declare_id!("CPEVMwmxCuhKVSkZb479Cj4FfXhq6VszHXdaFLGj9WLp");

#[program]
pub mod temporary_access_nft {
    use super::*;

    pub fn issue(ctx: Context<Create>, reference: [u8; 32], zone: u32, expires: i64) -> Result<()> {
        let r = &mut ctx.accounts.record;
        let actor = ctx.accounts.actor.key();
        let peer = ctx.accounts.peer.key();
        require!(reference != [0; 32] && actor != peer, Fault::Invalid);
        require!(zone != 0 && expires > Clock::get()?.unix_timestamp, Fault::Invalid);
        r.reference = reference;
        r.issuer = actor;
        r.holder = peer;
        r.state = 1;
        r.zone = zone;
        r.expires = expires;
        emit!(Changed { reference, state: 1 });
        Ok(())
    }

    pub fn verify(ctx: Context<Update>) -> Result<()> {
        let r = &ctx.accounts.record;
        require!(ctx.accounts.actor.key() == r.holder && r.state == 1 && Clock::get()?.unix_timestamp < r.expires, Fault::Invalid);
        emit!(Changed { reference: r.reference, state: r.state });
        Ok(())
    }

    pub fn revise(ctx: Context<Update>, revision: u32) -> Result<()> {
        let r = &mut ctx.accounts.record;
        require!(ctx.accounts.actor.key() == r.issuer && r.state == 1 && Clock::get()?.unix_timestamp < r.expires && revision > r.revision, Fault::Invalid);
        r.revision = revision;
        emit!(Changed { reference: r.reference, state: r.state });
        Ok(())
    }

    pub fn revoke(ctx: Context<Update>) -> Result<()> {
        let r = &mut ctx.accounts.record;
        require!(ctx.accounts.actor.key() == r.issuer && r.state == 1, Fault::Invalid);
        r.state = 2;
        emit!(Changed { reference: r.reference, state: r.state });
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(reference: [u8; 32])]
pub struct Create<'info> {
    #[account(mut)]
    pub actor: Signer<'info>,
    pub peer: Signer<'info>,
    #[account(init, payer = actor, space = 8 + Record::INIT_SPACE,
              seeds = [actor.key().as_ref(), reference.as_ref()], bump)]
    pub record: Account<'info, Record>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Update<'info> {
    pub actor: Signer<'info>,
    #[account(mut)]
    pub record: Account<'info, Record>,
}

#[account]
#[derive(InitSpace)]
pub struct Record {
    pub reference: [u8; 32],
    pub issuer: Pubkey,
    pub holder: Pubkey,
    pub state: u8,
    pub zone: u32,
    pub expires: i64,
    pub revision: u32,
}

#[event]
pub struct Changed {
    pub reference: [u8; 32],
    pub state: u8,
}

#[error_code]
pub enum Fault {
    #[msg("Invalid participant, reference or transition")]
    Invalid,
}
